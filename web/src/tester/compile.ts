/** Compiles a class's C and C++ programs, or its Java programs, a few at a time, each compiler in a sealed area of its own. */
import type { SourceFile } from "../engine/types";
import { type CompilerKind, Seal } from "./seal";
import type { RawCase } from "./types";

const AT_ONCE = 2; // each takes several hundred MB of memory
const PATIENCE = 60_000; // milliseconds for one program, which never count against the student

export class Compilers {
  private free: Seal[] = [];
  private all = new Set<Seal>();
  private waiting: (() => void)[] = [];
  private open = 0;
  private over = false;
  constructor(private startSeal: typeof Seal.start, private most = AT_ONCE, private kind: CompilerKind = "compiler") {}

  /** The program as bytes, or why there is none. Rejects only if the compiler can't be started or was stopped. */
  async compile(files: SourceFile[], main: string): Promise<Uint8Array | RawCase> {
    while (!this.over && this.open >= this.most && !this.free.length) await new Promise<void>((resolve) => this.waiting.push(resolve));
    if (this.over) throw new Error("The compiler was stopped");
    const seal = this.free.pop() ?? (await this.another());
    let late = false;
    const timer = setTimeout(() => ((late = true), seal.end()), PATIENCE);
    try {
      const made = await seal.compile(JSON.stringify({ files, main }));
      this.free.push(seal);
      return made;
    } catch {
      this.open--; // this one is broken; the next program gets a new one
      this.all.delete(seal);
      seal.end();
      if (this.over) throw new Error("The compiler was stopped");
      return { status: "unsupported", output: "", detail: late ? "more than the compiler can do in a minute" : "something that stops the compiler", path: null, line: null };
    } finally {
      clearTimeout(timer);
      this.next();
    }
  }

  private async another(): Promise<Seal> {
    this.open++;
    try {
      const seal = await this.startSeal(this.kind).catch(() => (this.over ? Promise.reject(new Error("stopped")) : this.startSeal(this.kind)));
      this.all.add(seal);
      if (this.over) seal.end();
      return seal;
    } catch (error) {
      this.open--;
      this.next();
      throw error;
    }
  }

  end() {
    this.over = true;
    this.all.forEach((seal) => seal.end());
    this.waiting.splice(0).forEach((go) => go());
  }
  private next() {
    this.waiting.shift()?.();
  }
}
