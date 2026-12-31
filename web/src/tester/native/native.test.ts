// @vitest-environment node
import { gunzipSync } from "node:zlib";
import { afterAll, beforeAll, expect, test } from "vitest";
// @ts-expect-error -- a plain script, without types
import { clangPieces, compilerCode, nativeRunner } from "../../../scripts/native-runner.mjs";
import type { RawCase } from "../types";

type Files = Record<string, string>;
let compile: (request: { files: { path: string; text: string }[]; main: string }) => Promise<Uint8Array | RawCase>;
let start: (bytes: Uint8Array) => (request: string, report: (r: string) => void) => void;
const real = globalThis.fetch;

beforeAll(async () => { // as compilerWorker.js does it
  const whole = gunzipSync(Buffer.concat(Object.values(clangPieces() as Record<string, Uint8Array>)));
  let from = whole.indexOf(10) + 1;
  const inside: Record<string, Uint8Array> = {};
  for (const [name, length] of JSON.parse(whole.subarray(0, from).toString()) as [string, number][]) inside[name] = whole.subarray(from, (from += length));
  globalThis.fetch = (async (address: URL) => {
    const name = String(address.href ?? address).split("/").at(-1)!;
    return new Response(inside[name] as BodyInit, { headers: { "Content-Type": name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream", "Content-Length": String(inside[name].length) } });
  }) as typeof fetch;
  const load = (code: string) => import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
  compile = await (await load(await compilerCode())).start();
  ({ start } = await load(await nativeRunner()));
}, 180_000);
afterAll(() => void (globalThis.fetch = real));

async function run(program: string | Files, tests = [""], main?: string): Promise<Partial<RawCase>[]> {
  const files = typeof program === "string" ? { [/iostream|std|bits\//.test(program) && !/stdio|stdlib/.test(program) ? "main.cpp" : "main.c"]: program } : program;
  const list = Object.entries(files).map(([path, text]) => ({ path, text }));
  const made = await compile({ files: list, main: main ?? list[0].path });
  if (!(made instanceof Uint8Array)) return [made];
  const cases: RawCase[] = [];
  start(made)(JSON.stringify({ files: list, tests, outputLimit: 64_000 }), (r) => { const { case: n, start: _, ...rest } = JSON.parse(r); if (n !== undefined) cases.push(rest); });
  return cases;
}
const said = async (...a: Parameters<typeof run>) => (await run(...a)).map((c) => [c.status, c.output ?? "", c.detail]);

test("programs in C read, print and end", async () => {
  expect(await said(`#include <stdio.h>\nint main(){int n;printf("n? ");scanf("%d",&n);printf("%d %.2f %Lf\\n",n*2,n/3.0,(long double)n);return 3;}`, ["21\n", "3"])).toEqual([["ok", "n? 42 7.00 21.000000\n", ""], ["ok", "n? 6 1.00 3.000000\n", ""]]);
  expect(await said(`#include<stdio.h>\n#include<conio.h>\nvoid main(){int a;clrscr();scanf("%d",&a);printf("%d",a);getch();}`, ["5"])).toEqual([["ok", "5", ""]]);
  expect(await said(`#include <stdio.h>\n#include <stdlib.h>\nint main(){char s[50];gets(s);puts(s);system("pause");}`, ["hello w\n"])).toEqual([["ok", "hello w\n", ""]]);
  expect(await said(`main(){int n=strlen("abc");printf("%d %d",n,twice(4));exit(0);}\nint twice(int x){return 2*x;}`)).toEqual([["ok", "3 8", ""]]);
}, 60_000);

test("the clock and random numbers are the same on every run", async () => {
  const [a, b] = await said(`#include <stdio.h>\n#include <stdlib.h>\n#include <time.h>\n#include <unistd.h>\nint main(){srand(time(NULL));time_t t=time(0);sleep(100);printf("%d %d %d",rand(),rand(),(int)(time(0)-t));}`, ["", ""]);
  expect(a).toEqual(b);
  expect(a[1]).toMatch(/^\d+ \d+ 100$/); // and sleeping takes no time
}, 60_000);

test.each<[string, string, unknown[]]>([
  ["a wrong pointer", `#include <stdio.h>\nint main(){puts("before");int*p=0;*(p+500000000)=1;}`, ["error", "before\n", "Used memory that doesn't belong to it (segmentation fault)"]],
  ["a division by zero", `#include <stdio.h>\nint main(){int z=0;printf("%d",1/z);}`, ["error", "", "Divided a whole number by zero"]],
  ["no end to a recursion", `int f(int n){int a[10];a[0]=n;return f(n+1)+a[0];}\nint main(){return f(0);}`, ["error", "", "Too many calls inside each other: a recursion without an end?"]],
  ["an assertion", `#include <assert.h>\nint main(){assert(1==2);}`, ["error", "", "Assertion failed: 1==2 (main.c: main: 2)"]],
  ["no memory left", `#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint main(){for(;;){char*p=malloc(50000000);if(!p){puts("none");return 1;}memset(p,1,50000000);}}`, ["ok", "none\n", ""]],
  ["32 bits in long", `#include <stdio.h>\nint main(){long f=1;for(int i=1;i<=13;i++)f*=i;printf("%ld",f);}`, ["ok", "1932053504", "uses long"]],
  ["no main", `int f(int x){return x;}`, ["not_compiled", "", "there is no main function"]],
  ["a function that is missing", `int f(int);\nint main(){return f(1);}`, ["not_compiled", "", "f is used but not defined"]],
  ["Windows", `#include <windows.h>\nint main(){Sleep(1);}`, ["unsupported", "", "windows.h"]],
  ["new processes", `#include <unistd.h>\nint main(){return fork();}`, ["unsupported", "", "fork"]],
  ["setjmp", `#include <setjmp.h>\njmp_buf b;int main(){return setjmp(b);}`, ["unsupported", "", "setjmp"]],
])("what is said about %s", async (_, program, wanted) => {
  expect(await said(program)).toEqual([wanted]);
}, 60_000);

test("C++ with the standard library, also as only GCC takes it", async () => {
  expect(await said(`#include <bits/stdc++.h>\nusing namespace std;\nint pick(int x){ if(x>0) return 1; }\nint main(){int n;cin>>n;vector<int>v(n);for(auto&x:v)cin>>x;sort(v.begin(),v.end());int c[n]={0};c[0]++;pick(-1);
    map<string,int>m;m["a"]=v[0];for(auto[k,x]:m)cout<<k<<x<<" ";cout<<c[0]<<c[n-1]<<__gcd(12,18)<<" "<<fixed<<setprecision(3)<<sqrt(2)<<endl;}`, ["3 3 1 2"])).toEqual([["ok", "a1 106 1.414\n", ""]]);
}, 60_000);

test("exceptions end a program without blaming it, and only when one is thrown", async () => {
  const program = `#include <iostream>\n#include <stdexcept>\nint main(){int n;std::cin>>n;try{if(n>1)throw std::runtime_error("x");std::cout<<"fine";}catch(std::exception&e){std::cout<<e.what();}}`;
  expect(await said(program, ["1", "2"])).toEqual([["ok", "fine", ""], ["unsupported", "", "exceptions (throw)"]]);
  expect(await said(`#include <iostream>\n#include <thread>\nint main(){std::thread t([]{std::cout<<1;});t.join();}`)).toEqual([["unsupported", "", "threads"]]);
}, 60_000);

test("mistakes are placed in the student's file", async () => {
  expect(await run("#include <iostream>\nusing namespace std;\nint main(){\n  int a = 1\n  cout << a;\n}")).toEqual([{ status: "not_compiled", detail: "expected ';' at end of declaration", path: "main.cpp", line: 4 }]);
  expect(await run("#include <iostream>\n#include <algorithm>\n#include <vector>\nstruct P{int x;};\nint main(){std::vector<P> v;\nstd::sort(v.begin(),v.end());}")).toMatchObject([{ status: "not_compiled", path: "main.cpp", line: 6 }]);
}, 60_000);

test("several files are compiled together, and other programs in the folder are left out", async () => {
  const files = { "main.cpp": `#include "util/stack.h"\n#include <iostream>\nint main(){Stack s;s.push(4);std::cout<<s.top()<<add(1,2);}`, "util/stack.h": `#pragma once\n#include <vector>\nclass Stack{std::vector<int> v;public:void push(int x);int top();};\nint add(int,int);`,
    "util/stack.cpp": `#include "stack.h"\nvoid Stack::push(int x){v.push_back(x);} int Stack::top(){return v.back();}\nint add(int a,int b){return a+b;}`, "other.cpp": "int main(){return 9;}", "../../escape.c": "int unused;" };
  expect(await said(files, [""], "main.cpp")).toEqual([["ok", "43", ""]]);
}, 60_000);

test("too much printing ends the program", async () => {
  expect((await run(`#include <stdio.h>\nint main(){for(;;)puts("xxxxxxxxxxxxxxxxxxxx");}`, ["", ""])).map((c) => [c.status, c.output!.length])).toEqual([["output_limit", 64_000]]);
}, 60_000);
