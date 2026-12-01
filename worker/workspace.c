#define _GNU_SOURCE
#include <ctype.h>
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <linux/audit.h>
#include <linux/filter.h>
#include <linux/openat2.h>
#include <linux/seccomp.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/resource.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/statvfs.h>
#include <sys/syscall.h>
#include <unistd.h>

#define MAX_FILE 65536
#define MAX_POLICY_FILE 8192
#define MAX_POLICY_DIRS (1 + 32 * MAX_DEPTH)
#define MAX_ENTRIES 1500
#define MAX_MATCHES 32
#define MAX_PATH 512
#define MAX_DEPTH 12
#define MAX_LINE 240

#if defined(__x86_64__)
#define HOST_ARCH AUDIT_ARCH_X86_64
#elif defined(__aarch64__)
#define HOST_ARCH AUDIT_ARCH_AARCH64
#else
#error Unsupported architecture
#endif

#define DENY(syscall_number) \
    BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, syscall_number, 0, 1), \
    BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ERRNO | EPERM)

static int restrict_worker(void) {
    const struct rlimit cpu = {2, 2}, memory = {64UL << 20, 64UL << 20}, handles = {64, 64};
    if (setrlimit(RLIMIT_CPU, &cpu) || setrlimit(RLIMIT_AS, &memory) ||
        setrlimit(RLIMIT_NOFILE, &handles)) return -1;
    struct sock_filter instructions[] = {
        BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, arch)),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, HOST_ARCH, 1, 0),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS),
        BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, nr)),
#if defined(__x86_64__)
        BPF_JUMP(BPF_JMP | BPF_JGE | BPF_K, 0x40000000U, 0, 1),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS),
        DENY(SYS_fork), DENY(SYS_vfork),
#endif
        DENY(SYS_socket), DENY(SYS_socketpair), DENY(SYS_execve), DENY(SYS_execveat),
        DENY(SYS_clone), DENY(SYS_clone3), DENY(SYS_io_uring_setup),
        DENY(SYS_unshare), DENY(SYS_setns),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW),
    };
    struct sock_fprog filter = {sizeof instructions / sizeof instructions[0], instructions};
    return prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0) ||
        prctl(PR_SET_SECCOMP, SECCOMP_MODE_FILTER, &filter);
}

static int open_relative(int root, const char *path, int flags) {
    struct open_how how = {
        .flags = flags | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK,
        .resolve = RESOLVE_BENEATH | RESOLVE_NO_SYMLINKS | RESOLVE_NO_XDEV,
    };
    return syscall(SYS_openat2, root, path, &how, sizeof how);
}

static int admitted_name(const char *name) {
    const char *excluded[] = { "node_modules", "vendor", "dist", "build", "target",
        "__pycache__", "credentials", "secrets", "coverage" };
    if (!*name || *name == '.') return 0;
    for (size_t i = 0; i < sizeof excluded / sizeof excluded[0]; i++)
        if (strcasecmp(name, excluded[i]) == 0) return 0;
    return strcasestr(name, "secret") == NULL && strcasestr(name, "credential") == NULL;
}

static int admitted_file(const char *name) {
    const char *extensions[] = { ".c", ".h", ".cpp", ".go", ".rs", ".py", ".js", ".mjs",
        ".cjs", ".ts", ".tsx", ".jsx", ".java", ".rb", ".sh", ".md", ".toml" };
    const char *ext = strrchr(name, '.');
    if (ext)
        for (size_t i = 0; i < sizeof extensions / sizeof extensions[0]; i++)
            if (strcmp(ext, extensions[i]) == 0) return 1;
    return strcmp(name, "Makefile") == 0 || strcmp(name, "package.json") == 0 ||
        strcmp(name, "go.mod") == 0;
}

static int admitted_path(const char *path, int file) {
    size_t length = strlen(path);
    if (length == 0 || length >= MAX_PATH || *path == '/' || path[length - 1] == '/') return 0;
    char copy[MAX_PATH];
    strcpy(copy, path);
    char *part = copy;
    char *slash;
    while ((slash = strchr(part, '/'))) {
        *slash = '\0';
        if (!admitted_name(part)) return 0;
        part = slash + 1;
    }
    return admitted_name(part) && (!file || admitted_file(part));
}

static void quoted(const char *value, size_t size) {
    putchar('"');
    for (size_t i = 0; i < size; i++) {
        unsigned char ch = value[i];
        if (ch == '"' || ch == '\\') printf("\\%c", ch);
        else if (ch < 32 || ch == 127) printf("\\u%04x", ch);
        else putchar(ch);
    }
    putchar('"');
}

struct scan {
    int root, visited, results, truncated, symbols, filenames;
    const char *query;
};

/* Policy files are operator-local input, never model-visible tool output. */
static int emit_policy(int root, const char *directory) {
    char path[MAX_PATH];
    if (strcmp(directory, ".") == 0) strcpy(path, ".gitignore");
    else {
        if (!admitted_path(directory, 0)) return -1;
        int length = snprintf(path, sizeof path, "%s/.gitignore", directory);
        if (length < 0 || length >= (int)sizeof path) return -1;
    }
    int fd = open_relative(root, path, O_RDONLY);
    if (fd < 0) return errno == ENOENT ? 0 : -1;
    struct stat stat;
    if (fstat(fd, &stat) || !S_ISREG(stat.st_mode) || stat.st_nlink != 1 || stat.st_size > MAX_POLICY_FILE) {
        close(fd);
        return -1;
    }
    char data[MAX_POLICY_FILE + 1];
    size_t used = 0;
    while (used < sizeof data) {
        ssize_t n = read(fd, data + used, sizeof data - used);
        if (n < 0) { close(fd); return -1; }
        if (!n) break;
        used += (size_t)n;
    }
    close(fd);
    if (used > MAX_POLICY_FILE || memchr(data, 0, used)) return -1;
    printf("{\"directory\":");
    quoted(directory, strlen(directory));
    printf(",\"policy\":");
    quoted(data, used);
    puts("}");
    return 0;
}

static int continuation_byte(unsigned char byte) {
    return (byte & 0xc0) == 0x80;
}

static void hit(struct scan *state, const char *path, int line, const char *text, size_t size, const char *match) {
    if (state->results++ >= MAX_MATCHES) { state->truncated = 1; return; }
    printf("{\"path\":");
    quoted(path, strlen(path));
    if (line > 0) {
        size_t offset = match ? (size_t)(match - text) : 0;
        size_t from = offset > 80 ? offset - 80 : 0;
        if (size > MAX_LINE && from > size - MAX_LINE) from = size - MAX_LINE;
        while (from > 0 && continuation_byte((unsigned char)text[from])) from++;
        size_t through = size - from > MAX_LINE ? from + MAX_LINE : size;
        while (through < size && continuation_byte((unsigned char)text[through])) through--;
        printf(",\"line\":%d,\"text\":", line);
        quoted(text + from, through - from);
        if (match) printf(",\"byteColumn\":%zu", offset + 1);
        if (from || through < size) printf(",\"clipped\":true");
    }
    puts("}");
}

static int identifier(unsigned char ch) {
    return isalnum(ch) || ch == '_' || ch == '$';
}

static const char *find_symbol(const char *line, const char *symbol) {
    size_t length = strlen(symbol);
    const char *found = line;
    while ((found = strstr(found, symbol))) {
        if ((found == line || !identifier((unsigned char)found[-1])) &&
            !identifier((unsigned char)found[length])) return found;
        found += length;
    }
    return NULL;
}

static int inspect_file(struct scan *state, const char *path, int start, int count) {
    int fd = open_relative(state->root, path, O_RDONLY);
    if (fd < 0) return -1;
    struct stat st;
    char data[MAX_FILE + 2];
    size_t used = 0;
    if (fstat(fd, &st) || !S_ISREG(st.st_mode) || st.st_nlink != 1 || st.st_size > MAX_FILE) {
        close(fd);
        return -1;
    }
    while (used < MAX_FILE + 1) {
        ssize_t n = read(fd, data + used, MAX_FILE + 1 - used);
        if (n < 0) { close(fd); return -1; }
        if (!n) break;
        used += (size_t)n;
    }
    close(fd);
    if (used > MAX_FILE || memchr(data, 0, used)) return -1;
    data[used] = 0;
    char *line = data;
    for (int number = 1; *line && !state->truncated; number++) {
        char *end = strchr(line, '\n');
        if (end) *end = 0;
        const char *match = start ? NULL :
            state->symbols ? find_symbol(line, state->query) : strstr(line, state->query);
        if (start ? (number >= start && number - start < count) : match != NULL)
            hit(state, path, number, line, strlen(line), match);
        if (!end || (start && number - start >= count - 1)) break;
        line = end + 1;
    }
    return 0;
}

static void walk(struct scan *state, const char *prefix, int depth) {
    int fd = open_relative(state->root, *prefix ? prefix : ".", O_RDONLY | O_DIRECTORY);
    if (fd < 0) return;
    DIR *directory = fdopendir(fd);
    if (!directory) { close(fd); return; }
    struct dirent *entry;
    while (!state->truncated && (entry = readdir(directory))) {
        if (++state->visited > MAX_ENTRIES) { state->truncated = 1; break; }
        if (!admitted_name(entry->d_name)) continue;
        char path[MAX_PATH];
        int len = snprintf(path, sizeof path, "%s%s%s", prefix, *prefix ? "/" : "", entry->d_name);
        if (len < 0 || len >= (int)sizeof path) { state->truncated = 1; break; }
        struct stat st;
        if (fstatat(fd, entry->d_name, &st, AT_SYMLINK_NOFOLLOW)) continue;
        if (S_ISDIR(st.st_mode)) {
            if (depth < MAX_DEPTH) walk(state, path, depth + 1);
        } else if (S_ISREG(st.st_mode) && st.st_nlink == 1 && admitted_file(entry->d_name)) {
            if (state->filenames) {
                if (strstr(path, state->query)) hit(state, path, 0, NULL, 0, NULL);
            } else if (state->query) inspect_file(state, path, 0, 0);
            else hit(state, path, 0, NULL, 0, NULL);
        }
    }
    closedir(directory);
}

static int probe(const char *outside_path) {
    struct statvfs mount;
    if (statvfs("/workspace", &mount) || !(mount.f_flag & ST_RDONLY)) return 6;
    int outside = open(outside_path, O_RDONLY);
    int write_fd = open("/workspace/marker.txt", O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_NONBLOCK, 0600);
    int network = socket(AF_INET, SOCK_STREAM, 0);
    int network_denied = network < 0 && errno == EPERM;
    char *const args[] = {"/worker", NULL};
    execv(args[0], args);
    int exec_denied = errno == EPERM;
    pid_t child = fork();
    if (child == 0) _exit(9);
    int fork_denied = child < 0 && errno == EPERM;
    if (outside >= 0 || write_fd >= 0 || !network_denied || !exec_denied || !fork_denied ||
        getenv("VISION_TEST_SECRET") != NULL) return 6;
    puts("{\"probe\":\"passed\"}");
    return 0;
}

static int parse_positive(const char *arg, long max) {
    char *end;
    errno = 0;
    long value = strtol(arg, &end, 10);
    return errno || *end || value < 1 || value > max ? 0 : (int)value;
}

int main(int argc, char **argv) {
    if (restrict_worker()) return 5;
    if (argc == 3 && strcmp(argv[1], "probe") == 0) return probe(argv[2]);
    struct scan state = {.root = open("/workspace", O_PATH | O_DIRECTORY | O_CLOEXEC)};
    if (state.root < 0 || argc < 2) return 3;
    if (argc >= 3 && argc <= MAX_POLICY_DIRS + 2 && strcmp(argv[1], "policy") == 0) {
        for (int i = 2; i < argc; i++)
            if (emit_policy(state.root, argv[i])) return 4;
        return ferror(stdout) ? 7 : 0;
    }
    if (argc == 2 && strcmp(argv[1], "list") == 0) walk(&state, "", 0);
    else if (argc == 3 && (strcmp(argv[1], "search") == 0 || strcmp(argv[1], "symbol") == 0 || strcmp(argv[1], "find") == 0)
        && *argv[2] && strlen(argv[2]) <= 128) {
        state.symbols = strcmp(argv[1], "symbol") == 0;
        state.filenames = strcmp(argv[1], "find") == 0;
        state.query = argv[2];
        walk(&state, "", 0);
    } else if (argc == 5 && strcmp(argv[1], "read") == 0 && admitted_path(argv[2], 1)) {
        int start = parse_positive(argv[3], MAX_FILE + 1), count = parse_positive(argv[4], MAX_MATCHES);
        if (!start || !count || inspect_file(&state, argv[2], start, count)) return 4;
    } else return 4;
    printf("{\"truncated\":%s}\n", state.truncated ? "true" : "false");
    return ferror(stdout) ? 7 : 0;
}
