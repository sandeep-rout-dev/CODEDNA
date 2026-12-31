/*
 * Linked with every C and C++ program in the Code Tester. All of it is weak, so a student's own function of the
 * same name wins.
 *
 * The compiler's library has no exceptions. When one is thrown, the program ends here with a mark, so that the
 * page can say that we can't go on, instead of blaming the student for a crash.
 */
#include <stddef.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

#define WEAK __attribute__((weak))
static void leave(const char *mark) {
  fflush(stdout);
  write(2, mark, strlen(mark));
  __builtin_trap();
}
WEAK void *__cxa_allocate_exception(size_t size) {
  static _Alignas(16) char room[4096];
  if (size > sizeof room) leave("\x01THROW");
  return room;
}
WEAK void __cxa_free_exception(void *thrown) {}
WEAK void __cxa_throw(void *thrown, void *type, void (*destroy)(void *)) { leave("\x01THROW"); }
WEAK void __cxa_rethrow(void) { leave("\x01THROW"); }
WEAK void *__cxa_begin_catch(void *thrown) { return thrown; }
WEAK void __cxa_end_catch(void) {}

/* What programs for a Windows console call. There is no screen to clear and no key to wait for. */
WEAK int system(const char *command) { return 0; }
WEAK int getch(void) { return getchar(); }
WEAK int getche(void) { return getchar(); }
WEAK int kbhit(void) { return 0; }
WEAK void clrscr(void) {}
WEAK char *gets(char *line) {
  char *at = line;
  int c;
  while ((c = getchar()) != EOF && c != '\n') *at++ = (char)c;
  *at = 0;
  return c == EOF && at == line ? NULL : line;
}
