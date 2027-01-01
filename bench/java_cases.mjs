// Demanding programs of our own for java.mjs: formats, the order of maps, texts of errors, everyday methods, numbers and
// maths. Each prints a lot, and real Java says what is right.
const sets = [];
{
const I = "import java.util.*;\nimport java.util.function.*;\nimport java.util.stream.*;\nimport java.math.*;\n", J = (b) => `${I}public class Main {\n${b}\n}`, m = (b) => `public static void main(String[] args) throws Exception { ${b} }`;
let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n, pick = (a) => a[rnd(a.length)];
const tries = (list) => `interface T { Object go() throws Exception; } static void t(T f){ try { System.out.println(f.go()); } catch (Exception e) { System.out.println(e); } }\n` + m(list.map((x) => `t(() -> ${x});`).join("\n"));
const P = {};
for (let k = 0; k < 8; k++) P["format" + k] = J(m(Array.from({ length: 250 }, () => { const v = pick([() => (rnd(2000000) - 1000000) / pick([1, 8, 10, 100, 1000, 7]), () => rnd(1000) / 1000 * 10 ** (rnd(30) - 15), () => rnd(40) + 0.5, () => (rnd(4000) - 2000) / 40, () => 0])(); const fl = pick(["", "", "-", "0", "+", " ", ",", "(", "+,", "0,", "#"]), c = pick("fffeg".split("")); const w = pick(["", "12", "20", "5"]); let f = fl; if (c === "e") f = f.replace(",", ""); if (c === "g") f = f.replace("#", ""); const need = /[-0]/.test(f) && !w ? "10" : w; return `System.out.printf("%${f}${need}${pick(["", ".0", ".1", ".2", ".3", ".8"])}${c}|", ${Number.isInteger(v) ? v.toFixed(1) : String(v).replace("e+", "e")}${rnd(9) === 0 ? "f" : ""});`; }).join("\n")));
const words = "apple banana cherry date elderberry fig grape honeydew kiwi lemon mango nectarine orange papaya quince raspberry strawberry tangerine ugli vanilla watermelon xigua yam zucchini Alice Bob Charlie David Emma Frank FB Ea Aa BB AaAa BBBB AaBB".split(" ");
for (let k = 0; k < 6; k++) P["maps" + k] = J(m(Array.from({ length: 50 }, () => { const w = Array.from({ length: rnd(28) + 1 }, () => pick(words)), l = `List.of(${w.map((x) => JSON.stringify(x)).join()})`, d = `Arrays.asList(${Array.from({ length: rnd(20) + 1 }, () => rnd(3) ? rnd(100000) : rnd(50)).join()})`; return pick([`System.out.println(new HashSet<>(${l}));`, `{ Map<String,Integer> q=new HashMap<>(); for(String s:${l}) q.put(s,q.getOrDefault(s,0)+1); System.out.println(q); }`, `{ Map<String,Integer> q=new HashMap<>(); for(String s:${l}) q.merge(s,1,Integer::sum); System.out.println(q); }`, `System.out.println(${l}.stream().collect(Collectors.groupingBy(String::length)));`, `System.out.println(${l}.stream().collect(Collectors.groupingBy(s->s,Collectors.counting())));`, `{ Set<Integer> s=new HashSet<>(); s.addAll(${d}); s.removeIf(x->x%3==0); System.out.println(s); System.out.println(new HashMap<>(s.stream().collect(Collectors.toMap(x->x,x->x*2)))); }`, `{ Map<Character,Integer> q=new HashMap<>(${rnd(20)}); for(char c:String.join("",${l}).toCharArray()) q.compute(c,(a,b)->b==null?1:b+1); System.out.println(q+" "+q.keySet()+q.values()); }`, `{ Map<String,List<Integer>> q=new HashMap<>(); int i=0; for(String s:${l}) q.computeIfAbsent(s,z->new ArrayList<>()).add(i++); q.remove("fig"); System.out.println(q.entrySet()); for(var e:q.entrySet()) System.out.print(e.getKey()+"="+e.getValue()+";"); System.out.println(); }`, `{ Map<Double,String> q=new HashMap<>(); for(int x:${d}) q.put(x/4.0,"v"); System.out.println(q); Map<Long,Integer> z=new HashMap<>(); for(int x:${d}) z.put(x*123456789L,x); System.out.println(z); }`, `{ Map<String,Integer> q=new LinkedHashMap<>(); for(String s:${l}) q.merge(s,1,Integer::sum); System.out.println(q+" "+new TreeMap<>(q)); q.remove("fig"); q.put("fig",9); System.out.println(q+" "+q.get("Aa")+q.containsKey("BB")); }`]); }).join("\n")));
P.parse = J(tries(['Integer.parseInt("x1")', 'Integer.parseInt("")', 'Integer.parseInt(null)', 'Integer.parseInt(" 5")', 'Integer.parseInt("99999999999")', 'Integer.parseInt("2147483648")', 'Integer.parseInt("-2147483648")', 'Integer.parseInt("-")', 'Integer.parseInt("12",2)', 'Long.parseLong("z")', 'Long.parseLong("")', 'Double.parseDouble("abc")', 'Double.parseDouble("")', 'Double.parseDouble("1.2.3")', 'Double.parseDouble(" 2.5 ")', 'Float.parseFloat("q")', 'Short.parseShort("99999")', 'Byte.parseByte("300")', 'Boolean.parseBoolean("TRUE")', 'Integer.valueOf("7.5")', 'java.math.RoundingMode.valueOf("X")', 'new BigDecimal("1").divide(new BigDecimal("3"))', 'BigInteger.ONE.divide(BigInteger.ZERO)', 'new BigInteger("x")', '5/(args0())'])).replace("interface T", "static int args0(){return 0;} interface T");
P.bounds = J(tries(['"abc".charAt(5)', '"abc".charAt(-1)', '"abc".substring(5)', '"abc".substring(2,1)', '"abc".substring(1,9)', '"abc".substring(3)+"!"', 'new StringBuilder("abc").charAt(7)', 'new StringBuilder("abc").deleteCharAt(7)', 'new StringBuilder("abc").insert(9,"x")', 'new StringBuilder("abc").delete(5,6)', 'new StringBuilder("abc").substring(2,9)', '{StringBuilder b=new StringBuilder("abc"); b.setCharAt(8,\'x\'); return b;}', 'new ArrayList<>(List.of(1,2)).get(2)', 'new ArrayList<Integer>().get(0)', 'new ArrayList<>(List.of(1)).remove(4)', 'new ArrayList<>(List.of(1)).set(4,1)', '{new ArrayList<>(List.of(1)).add(5,1); return 0;}', 'new LinkedList<>(List.of(1,2)).get(3)', 'Arrays.asList(1,2).get(4)', 'List.of(1,2,3).get(4)', 'List.of(1).get(2)', 'List.of(1).add(3)', 'new int[3][3]', 'new int[-2]', '{int[] a=new int[2]; a[2]=1; return 0;}', '{int[] a=new int[2]; return a[-1];}', '{int[][] a=new int[2][2]; return a[1][2];}', '{Object[] o=new String[1]; o[0]=1; return 0;}', 'Objects.checkIndex(5,3)', 'Arrays.copyOfRange(new int[3],2,9).length', 'Collections.emptyList().iterator().next()', 'new ArrayDeque<Integer>().pop()', 'new ArrayDeque<Integer>().removeFirst()', 'new Stack<Integer>().pop()', 'new Stack<Integer>().peek()', 'new PriorityQueue<Integer>().remove()', 'new PriorityQueue<Integer>().poll()', 'new LinkedList<Integer>().getFirst()', 'new TreeMap<String,Integer>().firstKey()', 'Optional.empty().get()', 'Optional.empty().orElseThrow()', 'Stream.of(1,2).iterator().next()', 'Objects.requireNonNull(null)', 'Objects.requireNonNull(null,"need it")', '{var l=new ArrayList<>(List.of(1,2,3)); for(int x:l) l.remove(0); return l;}', '{Object o="s"; Integer i=(Integer)o; return i;}', '{String s=null; return s.length();}', 'Collections.unmodifiableList(new ArrayList<>(List.of(1))).add(2)'].map((x) => x.replace(/^(.*;.*)$/s, (a) => a))));
P.formats = J(m(`System.out.println(String.format("%d %5d|%-5d|%05d %,d %+d %(d %x %X %o %#x %08X",1,42,42,42,-1234567,5,-9,255,255,8,255,48879)); System.out.println(String.format("%s %10s|%-10s|%.2s %S %c %C %b %B %n%%",1.5,"ab","ab","abcdef","up",'c','d',true,null)); System.out.println(String.format("%d %d",Long.MIN_VALUE,new BigInteger("123456789012345678901234567890"))); System.out.println(String.format("%2$s %1$s %<s","a","b")); System.out.printf("%.2f %.3f %10.1f|%n",new BigDecimal("2.345"),new BigDecimal("-0.0005"),new BigDecimal("12345.65")); System.out.printf("%f %f %e %s%n",Double.NaN,Double.NEGATIVE_INFINITY,0.0,Double.POSITIVE_INFINITY); System.out.printf(Locale.US,"%.1f%n",0.25); System.out.println("%d-%s".formatted(3,"x")); System.out.printf("%5.1f%%%n",45.678); System.out.printf("%s %s%n",new int[0].length,Arrays.asList(1,null)); System.out.printf("%.0f %.0f %.0f %.1f %.2f%n",0.5,1.5,2.5,0.05,1.005);`));
P.badformat = J(tries(['String.format("%d",1.5)', 'String.format("%f",1)', 'String.format("%d %d",1)', 'String.format("%q",1)', 'String.format("%.2d",1)', 'String.format("%s")', 'String.format("%c","str")', 'String.format("%-d",1)', 'String.format("%d",(Object)null)']));
P.decimal = J(m(`System.out.println(new java.text.DecimalFormat("#.##").format(3.14159)+" "+new java.text.DecimalFormat("0.00").format(2.5)+" "+new java.text.DecimalFormat("#,###.0").format(1234567.891)+" "+new java.text.DecimalFormat("00.#").format(1.25)+" "+new java.text.DecimalFormat("0.0").format(0.25)+" "+new java.text.DecimalFormat("0.0").format(0.35)); System.out.println(Math.round(-2.5)+" "+Math.rint(2.5)+" "+Math.floorMod(-7,3)+" "+Math.hypot(3,4)+" "+Math.pow(2,0.5)+" "+Math.cbrt(27)+" "+Math.log10(1000)+" "+Math.toDegrees(1)+" "+Math.sin(1)+" "+Math.exp(1)+" "+Math.tan(2)+" "+Math.atan2(1,2)); System.out.println(new BigDecimal("10").divide(new BigDecimal("3"),5,RoundingMode.HALF_UP)+" "+new BigDecimal("1.0").equals(new BigDecimal("1.00"))+" "+new BigDecimal("1e5")+" "+new BigDecimal(0.1).toString().length()); System.out.println((float)0.1+" "+1.0f/3+" "+1e7+" "+1.0e-3+" "+123456789.0+" "+100f+" "+1e21+" "+(double)Long.MAX_VALUE+" "+Float.MAX_VALUE);`));
P.random = J(m(`Random r=new Random(5); System.out.println(r.nextInt(5,10)+" "+r.nextLong()+" "+r.nextGaussian()+" "+r.nextFloat()+" "+r.nextInt(16)); List<Integer> l=new ArrayList<>(List.of(1,2,3,4,5,6)); Collections.shuffle(l,new Random(3)); System.out.println(l); System.out.println(new Random(9).ints(5,0,10).boxed().toList()+" "+new Random(9).doubles(2).boxed().toList()); byte[] b=new byte[5]; new Random(1).nextBytes(b); System.out.println(Arrays.toString(b)); System.out.println(new Random(4).ints(3).boxed().toList());`));
P.queues = J(m(`PriorityQueue<Integer> p=new PriorityQueue<>(List.of(5,3,8,1,9,2)); System.out.println(p); p.add(0); p.remove(3); System.out.println(p); PriorityQueue<String> q=new PriorityQueue<>(Comparator.comparing(String::length).reversed()); for(String s:"a bbb cc dddd e ff".split(" ")) q.add(s); System.out.println(q); StringBuilder b=new StringBuilder(); while(!q.isEmpty()) b.append(q.poll()).append(' '); System.out.println(b); ArrayDeque<Integer> d=new ArrayDeque<>(); d.push(1); d.addLast(2); d.offerFirst(0); System.out.println(d); Stack<Integer> s=new Stack<>(); s.push(1); s.push(2); System.out.println(s+" "+s.search(1)); TreeMap<String,Integer> t=new TreeMap<>(Map.of("b",1,"a",2,"c",3)); System.out.println(t.headMap("b",true)+" "+t.ceilingKey("bb")+" "+t.descendingMap()+" "+t.pollFirstEntry()); BitSet bs=new BitSet(); bs.set(3); bs.set(5); System.out.println(bs); EnumMap<RoundingMode,Integer> em=new EnumMap<>(RoundingMode.class); em.put(RoundingMode.DOWN,1); System.out.println(em); Iterator<Integer> it=new TreeSet<>(List.of(3,1,2)).descendingIterator(); while(it.hasNext()) System.out.print(it.next());`));
P.text = J(m(`System.out.println("a,b;c d".split("[,; ]").length+" "+"x1y22z".replaceAll("[0-9]+","#")+" "+"Hello".matches("H.*o")+" "+"  hi ".strip()+"|"+" ".isBlank()+" "+"abc".indexOf('c')+" "+"a-b-c".lastIndexOf("-")+" "+"b".compareToIgnoreCase("A")+" "+"Hi".chars().sum()); var mm=java.util.regex.Pattern.compile("(\\\\w+)@(\\\\w+)").matcher("me@home you@work"); while(mm.find()) System.out.print(mm.group(1)+"/"+mm.group(2)+" "); System.out.println(String.valueOf(new char[]{'a','b'})+" "+"é".length()+" "+"straße".toUpperCase()+" "+"A".repeat(0)+"|"+Character.getNumericValue('7')+Character.isLetter('x')+(char)98+" "+"%s".formatted("z")+" "+String.join("-",new TreeSet<>(Set.of("q","p")))); StringBuilder sb=new StringBuilder(); for(int i=0;i<5;i++) sb.append(i).append(i%2==0?"e":"o"); System.out.println(sb.reverse()+" "+sb.indexOf("o")+" "+sb.length()); System.out.println("a\\tb\\\\n"+'\\u0041'+" "+"x".equals(null)+" "+"ABC".contains("B")+" "+"abc".hashCode()); System.out.println("one two".toCharArray().length+" "+"Mississippi".replace("ss","SS")+" "+new String("ab").intern()+" "+"b,a".split(",")[1]); char c='a'; c+=1; c++; System.out.println(c); int x=5; x+=3.7; System.out.println(x+" "+(x++ + ++x)+" "+(5>3?"y":'n')+" "+(byte)300+" "+(short)70000+" "+(int)1e20+" "+(long)-1.9+" "+(char)66+" "+0x1F+" "+0b101+" "+017+" "+1_000);`));
P.oop = J(`static abstract class A{static int n=0; protected String nm; A(String s){nm=s;n++; init();} void init(){System.out.println("A.init");} abstract int f(); public String toString(){return getClass().getSimpleName()+":"+nm+":"+f();}} static class B extends A{int v=7; B(String s){super(s);} void init(){System.out.println("B.init "+v);} int f(){return v;}} static class C extends B{C(){super("c");} int f(){return super.f()*2;} @Override public boolean equals(Object o){return o instanceof C;} @Override public int hashCode(){return 1;}} enum Op implements IntBinaryOperator{ADD("+"){public int applyAsInt(int a,int b){return a+b;}},MUL("*"){public int applyAsInt(int a,int b){return a*b;}}; final String s; Op(String s){this.s=s;}} static int fib(int n){return n<2?n:fib(n-1)+fib(n-2);} static <T> void sw(T[] a,int i,int j){T t=a[i];a[i]=a[j];a[j]=t;} static int va(int... x){return x.length;} static class Res implements AutoCloseable{public void close(){System.out.println("closed");}}\n` + m(`System.out.println(new B("b")+" "+new C()+" "+A.n); System.out.println(new C().equals(new C())); for(Op o:Op.values()) System.out.println(o+o.s+o.applyAsInt(3,4)+" "+o.name()+o.getDeclaringClass().getSimpleName()); System.out.println(fib(27)); Integer[] a={1,2}; sw(a,0,1); System.out.println(Arrays.toString(a)+va()+va(1,2)); try(Res r=new Res()){System.out.println("in"); throw new IllegalStateException("bad");}catch(IllegalStateException e){System.out.println(e.getMessage());}finally{System.out.println("fin");} outer: for(int i=0;i<3;i++) for(int j=0;j<3;j++){ if(j==2) continue outer; if(i==2) break outer; System.out.print(i+""+j+" ");} System.out.println(); int day=3; switch(day){case 1: System.out.println("one"); case 3: System.out.println("three"); case 4: System.out.println("four"); break; default: System.out.println("x");} Integer p=127,q=127; System.out.println((p==q)+" "+p.equals(q)); Runnable run=()->System.out.println("run"); run.run(); Supplier<List<String>> sp=ArrayList::new; System.out.println(sp.get()); System.out.println(new B("z").getClass().getName()+" "+int[].class.getSimpleName()+" "+String.class.getName()); Object o=3.5; String d=switch(o){case Integer i when i>3->"big"; case Double dd->"dbl"+dd; default->"?";}; System.out.println(d); var list=Stream.iterate(1,i->i*2).limit(8).filter(i->i>4).map(String::valueOf).collect(Collectors.toList()); System.out.println(list+" "+IntStream.range(0,5).mapToObj(i->"n"+i).collect(Collectors.joining("|","<",">"))+" "+Stream.of(3,1,2).sorted(Comparator.reverseOrder()).toList()+" "+IntStream.of(4,5).summaryStatistics()); System.out.println(Stream.of("x","yy").collect(Collectors.partitioningBy(s->s.length()>1))+" "+Stream.of(1,2,3).reduce(0,Integer::sum)+" "+DoubleStream.of(1,2).average());`));
P.unused1 = J(`static int f(int[] a){return a[5];}\n` + m(`f(new int[2]); System.out.println("went on");`)); P.unused2 = J(m(`Object o="s"; Integer i=(Integer)o; System.out.println("went on");`)); P.unused3 = J(m(`int[] a=new int[-1]; System.out.println("went on");`)); P.unused4 = J(m(`int z=0; int q=5/z; System.out.println("went on");`)); P.exit = J(m(`System.out.print("a"); Runtime.getRuntime(); System.exit(3); System.out.println("b");`));
P.threads = J(`static int n=0; static final Object L=new Object();\n` + m(`Thread[] t=new Thread[5]; for(int i=0;i<5;i++){int k=i; t[i]=new Thread(()->{for(int j=0;j<100;j++) synchronized(L){n+=k;}},"w"+i); t[i].start();} for(Thread x:t) x.join(); System.out.println(n+" "+t[1].getName()); java.util.concurrent.atomic.AtomicInteger a=new java.util.concurrent.atomic.AtomicInteger(); a.incrementAndGet(); System.out.println(a); Thread w=new Thread(){public void run(){System.out.println("sub");}}; w.start(); w.join(); java.util.concurrent.ConcurrentHashMap<String,Integer> c=new java.util.concurrent.ConcurrentHashMap<>(); for(String s:"pear plum apple fig kiwi lime".split(" ")) c.merge(s,1,Integer::sum); System.out.println(c);`));
sets.push(P);
}
{
const I = "import java.util.*;\nimport java.util.function.*;\nimport java.util.stream.*;\nimport java.math.*;\nimport java.io.*;\nimport java.time.*;\n", J = (b) => `${I}public class Main {\n${b}\n}`, m = (b) => `public static void main(String[] args) throws Exception { ${b} }`;
const tries = (list) => J(`interface T { Object go() throws Exception; } static void t(T f){ try { Object o=f.go(); System.out.println(o instanceof int[] a?Arrays.toString(a):o instanceof Object[] b?Arrays.deepToString(b):o instanceof char[] c?new String(c):String.valueOf(o)); } catch (Exception e) { System.out.println(e); } }\nrecord P(String n,int a){} record Q(P p,double d,List<Integer> l){} enum C{RED,GREEN} static class N{int v;}\n` + m(list.map((x) => `t(() -> ${x});`).join("\n")));
const L = (s) => s.trim().split("\n").map((x) => x.trim()).filter(Boolean);
const P = {
strings: [tries(L(`"a,b,,c,,".split(",")
"a,b,,c,,".split(",",-1)
"a1b2".split("")
" x  y ".split(" ")
"".split(",").length
"x".split("x").length
"a.b.c".split("\\\\.")
"a|b".split("\\\\|")
"AbC".equalsIgnoreCase("aBc")+" "+"b".compareTo("abc")+" "+"apple".compareTo("apricot")
"hello".indexOf("l",3)+" "+"hello".indexOf("z")+" "+"hello".lastIndexOf('l')
"hello".replace('l','L')+"hello".replaceFirst("l","_")
"a\\nb\\r\\nc".lines().toList()
"  pad ".stripLeading()+"|"+"  pad ".stripTrailing()+"|"
"x".concat("y")+"abc".endsWith("bc")+"abc".startsWith("b",1)
"hello world foo".chars().filter(c->"aeiou".indexOf(c)>=0).count()
"Hello".chars().mapToObj(c->(char)c).map(String::valueOf).collect(Collectors.joining("-"))
String.valueOf(3.0f)+String.valueOf(true)+String.valueOf('c')+String.valueOf(10L)
"ab".toCharArray()
new String(new char[]{'x','y','z'},1,2)
String.copyValueOf(new char[]{'q'})
"%05d|%5s|%-5s|".formatted(42,"a","b")
"abc".contentEquals(new StringBuilder("abc"))
"Tab\\tNew".strip().length()
"racecar".equals(new StringBuilder("racecar").reverse().toString())
new StringBuilder("hello").replace(1,3,"EY").append(1.5).append('c').append(true).insert(0,7).toString()
new StringBuilder().append(new char[]{'a'}).append((Object)null).append("xyz",1,2).length()
new StringBuilder("abcabc").lastIndexOf("b")+" "+new StringBuilder("abc").compareTo(new StringBuilder("abd"))
"a-b".translateEscapes()
"abc".codePointAt(1)+" "+"😀x".length()+" "+"😀x".codePointCount(0,3)
"MiXed".toUpperCase(Locale.ROOT)+"MiXed".toLowerCase()
"one  two".split("\\\\s+")
"k=v;k2=v2".split("[=;]")
"aaa".replaceAll("a*","X")
"abc".replaceAll("(a)(b)","$2$1")
"x1".matches("[a-z]\\\\d")
"test123abc".replaceAll("\\\\D","")
new StringJoiner(", ","{","}").add("a").add("b")
new StringJoiner("-").setEmptyValue("none")
String.join("/",List.of("a","b"))
"abc".regionMatches(true,1,"XBC",1,2)
"Zebra apple Mango".split(" ").length+Arrays.stream("Zebra apple Mango".split(" ")).sorted(String.CASE_INSENSITIVE_ORDER).toList().toString()
"%s".formatted(List.of(1.0,2.5))
"ünï".toUpperCase()+"é".equals("é")
Character.toString(97)+Character.toUpperCase('q')+Character.isWhitespace(' ')+Character.isLetterOrDigit('_')+Character.isUpperCase('A')+Character.digit('f',16)+Character.forDigit(11,16)+(int)Character.forDigit(3,10)
Character.getNumericValue('a')+" "+Character.MAX_VALUE+0+" "+Character.isAlphabetic('z')+" "+Character.compare('a','c')`))],
numbers: [tries(L(`Integer.MAX_VALUE+1
Math.abs(Integer.MIN_VALUE)
Integer.toBinaryString(-5)+" "+Integer.toOctalString(64)+" "+Integer.toHexString(255)+" "+Integer.toString(255,36)
Integer.bitCount(255)+" "+Integer.reverse(1)+" "+Integer.highestOneBit(100)+" "+Integer.numberOfTrailingZeros(8)+" "+Integer.numberOfLeadingZeros(1)
Integer.compare(3,5)+" "+Integer.signum(-9)+" "+Integer.max(1,2)+" "+Integer.sum(1,2)+" "+Integer.parseInt("+7")+" "+Integer.valueOf("ff",16)
Long.MAX_VALUE+1
Long.toBinaryString(5L)+Long.toHexString(-1L)+" "+Long.numberOfTrailingZeros(16)
(int)3.99+" "+(int)-3.99+" "+(long)1e19+" "+(int)Double.NaN+" "+(char)97+" "+(byte)200+" "+(short)40000
5/2+" "+-5/2+" "+-5%2+" "+5%-2+" "+5.0/2+" "+5/2.0f+" "+-5.5%2
1.0/0+" "+-1.0/0+" "+0.0/0+" "+(0.0==-0.0)+" "+Double.valueOf(0.0).equals(-0.0)+" "+Double.compare(0.0,-0.0)
0.1+0.2
0.1f+0.2f
0.1f+0.2
1e-5+" "+1e-3+" "+1e7+" "+1.0e6+" "+123456789012.0+" "+1e16+" "+1e100
100.0f+" "+1e10f+" "+3.4e38f+" "+1.17549435E-38f+" "+0.001f+" "+16777216f
Math.round(0.49999999999999994)+" "+Math.round(-0.5)+" "+Math.round(1.5f)+" "+Math.round(1e18)
Math.ceil(-0.5)+" "+Math.floor(-0.5)+" "+Math.rint(1.5)+" "+Math.rint(-2.5)
Math.sqrt(-1)+" "+Math.pow(0,0)+" "+Math.pow(2,10)+" "+Math.pow(2,-1)+" "+Math.pow(-8,1.0/3)
Math.floorDiv(-7,2)+" "+Math.floorMod(-7,2)+" "+Math.max(-0.0,0.0)+" "+Math.min(1,2L)+" "+Math.signum(-2.0)+" "+Math.clamp(15,0,10)
Math.addExact(Integer.MAX_VALUE,1)
Math.multiplyExact(1<<20,1<<20)
Math.toIntExact(1L<<40)
Math.negateExact(Integer.MIN_VALUE)
Math.sin(0.5)+" "+Math.cos(0.5)+" "+Math.tan(0.5)+" "+Math.asin(0.5)+" "+Math.acos(0.5)+" "+Math.atan(0.5)
Math.log(10)+" "+Math.log10(2)+" "+Math.exp(2)+" "+Math.log1p(0.1)+" "+Math.expm1(0.1)+" "+Math.sinh(1)+" "+Math.cosh(1)+" "+Math.tanh(1)
Math.toRadians(180)+" "+Math.PI+" "+Math.E+" "+Math.hypot(1,1)+" "+Math.cbrt(2)+" "+Math.ulp(1.0)
Double.MAX_VALUE+" "+Double.MIN_VALUE+" "+Float.MIN_VALUE+" "+Long.MIN_VALUE+" "+Short.MAX_VALUE+" "+Byte.MIN_VALUE
Double.toString(5)+" "+Double.parseDouble("1e3")+" "+Double.parseDouble("0x1p3")+" "+Double.valueOf("  7  ")+" "+Double.isNaN(0.0/0)+" "+Double.hashCode(1.5)
Double.toHexString(1.0)
Float.parseFloat("3.14159265358979")+" "+(double)3.14f+" "+(float)3.141592653589793
Long.parseLong("-9223372036854775808")+" "+Long.hashCode(1L<<33)+" "+Long.compare(1,2)
1<<33
1L<<33
-1>>>1
-1>>1
(5&3)+" "+(5|3)+" "+(5^3)+" "+(~5)
'a'+1
(char)('a'+1)
'a'+'b'+"c"
"c"+'a'+1
07+0xFF+0b11+1_000
new BigInteger("2").pow(100)+" "+BigInteger.valueOf(17).mod(BigInteger.valueOf(5))+" "+new BigInteger("-17").remainder(BigInteger.valueOf(5))+" "+BigInteger.TEN.gcd(BigInteger.valueOf(4))+" "+new BigInteger("97").isProbablePrime(10)+" "+BigInteger.valueOf(3).modPow(BigInteger.valueOf(200),BigInteger.valueOf(13))+" "+BigInteger.valueOf(144).sqrt()
new BigInteger("ff",16)+" "+BigInteger.valueOf(255).toString(2)+" "+new BigInteger("123").compareTo(BigInteger.ONE)+" "+BigInteger.TWO.negate().abs()+" "+new BigInteger("12345678901234567890").longValue()+" "+BigInteger.ONE.shiftLeft(70)
new BigDecimal("1.10").add(new BigDecimal("2.205"))+" "+new BigDecimal("1.10").multiply(new BigDecimal("3"))+" "+new BigDecimal("2.50").stripTrailingZeros()+" "+new BigDecimal("100").stripTrailingZeros()+" "+new BigDecimal("100").stripTrailingZeros().toPlainString()
new BigDecimal("2.345").setScale(2,RoundingMode.HALF_UP)+" "+new BigDecimal("2.345").setScale(2,RoundingMode.HALF_EVEN)+" "+new BigDecimal("-2.5").setScale(0,RoundingMode.DOWN)+" "+new BigDecimal("1").divide(new BigDecimal("8"))+" "+new BigDecimal("1").divide(new BigDecimal("3"),MathContext.DECIMAL32)
BigDecimal.valueOf(2.5)+" "+new BigDecimal(2.5)+" "+BigDecimal.valueOf(100,2)+" "+new BigDecimal("1E+3").toPlainString()+" "+new BigDecimal("0.000001234")+" "+new BigDecimal("0.0000001234")+" "+new BigDecimal(0.1)
new BigDecimal("1.25").setScale(1)
Integer.valueOf(128)==Integer.valueOf(128)
Integer.parseInt("-0")+Integer.parseUnsignedInt("4294967295")+Integer.toUnsignedString(-1)+Integer.divideUnsigned(-1,2)
Boolean.logicalXor(true,false)+" "+Boolean.toString(false)+" "+Boolean.compare(true,false)+" "+Boolean.hashCode(true)`))],
collections: [tries(L(`{List<Integer> l=new ArrayList<>(List.of(5,3,1)); Collections.sort(l); Collections.reverse(l); Collections.swap(l,0,2); l.add(1,9); l.remove(Integer.valueOf(3)); l.remove(0); return l+" "+Collections.max(l)+Collections.min(l)+Collections.frequency(l,9);}
{List<String> l=new ArrayList<>(List.of("b","a","C")); l.sort(null); l.replaceAll(String::toUpperCase); l.removeIf(s->s.equals("A")); return l+" "+l.contains("B")+l.indexOf("C")+l.subList(0,1);}
{List<P> l=new ArrayList<>(List.of(new P("x",3),new P("y",1),new P("a",3))); l.sort(Comparator.comparingInt(P::a).reversed().thenComparing(P::n)); return l;}
Collections.nCopies(3,"z")+" "+Collections.emptyList()+Collections.emptyMap()+Collections.singletonList(1)+Collections.unmodifiableMap(new TreeMap<>(Map.of(1,2)))
{List<Integer> l=new ArrayList<>(List.of(1,2,3,4,5)); Collections.rotate(l,2); return l+" "+Collections.binarySearch(List.of(1,3,5),4)+Collections.disjoint(l,List.of(9));}
{List<Integer> l=new LinkedList<>(List.of(1,2,3)); ListIterator<Integer> i=l.listIterator(); while(i.hasNext()){int v=i.next(); if(v==2){i.set(20); i.add(21);}} return l;}
{var d=new ArrayDeque<>(List.of(1,2,3)); d.addFirst(0); return d+" "+d.peekLast()+d.pollFirst()+d.size()+d.contains(2);}
{var t=new TreeMap<String,Integer>(Comparator.reverseOrder()); t.put("a",1); t.put("c",3); t.put("b",2); return t+" "+t.firstKey()+t.lastEntry()+t.floorKey("bb")+t.higherKey("b")+t.subMap("c","a")+t.tailMap("b");}
{var t=new TreeSet<>(List.of(5,1,9)); return t+" "+t.first()+t.last()+t.headSet(5)+t.tailSet(5)+t.floor(4)+t.ceiling(6)+t.lower(1)+t.descendingSet()+t.pollFirst();}
{var m=new HashMap<String,Integer>(); return m.put("a",1)+" "+m.put("a",2)+m.putIfAbsent("a",3)+m.getOrDefault("z",-1)+m.remove("a")+m.isEmpty()+m.get("q")+m.containsValue(2);}
{var m=new TreeMap<String,Integer>(Map.of("a",1,"b",2)); m.replaceAll((k,v)->v*10); m.entrySet().removeIf(e->e.getValue()>10); return m+" "+m.equals(Map.of("a",10))+m.hashCode();}
{var s=new LinkedHashSet<>(List.of(3,1,2)); s.add(3); s.retainAll(Set.of(1,3)); return s+" "+s.equals(Set.of(1,3))+s.hashCode();}
{var m=new LinkedHashMap<Integer,Integer>(16,.75f,true){protected boolean removeEldestEntry(Map.Entry<Integer,Integer> e){return size()>2;}}; m.put(1,1); m.put(2,2); m.get(1); m.put(3,3); return m;}
{Iterator<Integer> i=new ArrayList<>(List.of(1,2)).iterator(); i.next(); i.remove(); i.next(); return i.hasNext();}
{Vector<Integer> v=new Vector<>(List.of(1,2)); v.addElement(3); return v+" "+v.elementAt(1)+v.firstElement()+v.capacity();}
{Hashtable<String,Integer> h=new Hashtable<>(); h.put("one",1); h.put("two",2); h.put("three",3); h.put("four",4); return h;}
List.of(1,2).equals(Arrays.asList(1,2))+" "+List.of("a","b").hashCode()+" "+new P("x",1).hashCode()+" "+Map.entry("k","v")+" "+new AbstractMap.SimpleEntry<>("a",1)
new Q(new P("n",2),1.5,List.of(1))+" "+new Q(null,0,null)
C.RED.compareTo(C.GREEN)+" "+C.valueOf("GREEN").ordinal()+" "+EnumSet.allOf(C.class)+" "+new EnumMap<C,Integer>(Map.of(C.GREEN,1))
C.valueOf("BLUE")
{int[] a={5,2,8}; Arrays.sort(a); return Arrays.binarySearch(a,5)+Arrays.toString(a)+Arrays.stream(a).sum()+Arrays.hashCode(a)+Arrays.equals(a,new int[]{2,5,8})+Arrays.toString(Arrays.copyOf(a,5))+Arrays.toString(Arrays.copyOfRange(a,1,3));}
{Integer[] a={5,2,8}; Arrays.sort(a,Collections.reverseOrder()); return a;}
{int[][] a={{3,1},{1,2}}; Arrays.sort(a,(x,y)->x[0]-y[0]); return a;}
{int[] a=new int[5]; Arrays.fill(a,7); Arrays.setAll(a,i->a[i]*i); return a;}
{char[] c="hello".toCharArray(); Arrays.sort(c); return c;}
{String[] s={"b","B","a"}; Arrays.sort(s); return s;}
{double[] d={2.5,-1}; Arrays.sort(d); return Arrays.toString(d)+Arrays.toString(new boolean[2])+Arrays.toString(new char[]{'x'})+Arrays.toString((int[])null)+Arrays.toString(new String[2]);}
{int[] a={1,2,3}; int[] b=a.clone(); b[0]=9; System.arraycopy(a,0,b,1,2); return b;}
new ArrayList<>(List.of(1,2,3)).toArray(new Integer[0])
List.copyOf(List.of(1)).getClass()==null
new ArrayList<>(List.of(1,2,3)).reversed()+" "+List.of(1,2).getFirst()+new ArrayList<>(List.of(4,5)).getLast()
{List<Integer> l=Arrays.asList(1,2); l.add(3); return l;}
Collections.addAll(new ArrayList<Integer>(),1,2)
{PriorityQueue<int[]> q=new PriorityQueue<>((a,b)->a[1]-b[1]); q.add(new int[]{1,9}); q.add(new int[]{2,3}); return q.poll();}`))],
streams: [tries(L(`IntStream.rangeClosed(1,5).filter(i->i%2==1).map(i->i*i).sum()
Stream.of("bb","a","ccc").sorted(Comparator.comparing(String::length)).map(String::toUpperCase).toList()
Stream.of(1,2,3,4).skip(1).limit(2).peek(x->{}).anyMatch(x->x>2)
Stream.of(List.of(1,2),List.of(3)).flatMap(List::stream).mapToInt(Integer::intValue).max().getAsInt()
Stream.of(1,1,2).distinct().count()
Stream.of("a","b").collect(Collectors.toMap(s->s,String::length))
Stream.of("a","a").collect(Collectors.toMap(s->s,String::length))
Stream.of(1,2,3,4).collect(Collectors.partitioningBy(x->x%2==0,Collectors.summingInt(x->x)))
Stream.of(1,2,3).collect(Collectors.averagingDouble(x->x))+" "+Stream.of(1,2).collect(Collectors.summarizingInt(x->x))
Stream.of("x","yy","zz").collect(Collectors.groupingBy(String::length,TreeMap::new,Collectors.mapping(s->s+"!",Collectors.toList())))
Stream.iterate(1,x->x<50,x->x*3).toList()
Stream.generate(()->"q").limit(3).collect(Collectors.joining())
IntStream.of(3,1,2).boxed().sorted(Collections.reverseOrder()).toList()
Stream.of(5,3).min(Integer::compare)+" "+Stream.empty().findFirst()+" "+Optional.of(3).map(x->x+1)+Optional.ofNullable(null).isPresent()+Optional.of("a").filter(s->s.isEmpty()).orElse("none")
Stream.of(1,2,3,4,5).reduce((a,b)->a*b).get()+" "+IntStream.range(0,3).mapToObj(Integer::toString).collect(Collectors.toCollection(LinkedList::new))
DoubleStream.of(1.5,2.5).sum()+" "+DoubleStream.of(1,2).summaryStatistics()+" "+LongStream.rangeClosed(1,20).reduce(1,(a,b)->a*b)
Arrays.stream(new String[]{"x","y"}).takeWhile(s->s.equals("x")).toList()+" "+Stream.concat(Stream.of(1),Stream.of(2)).toList()
Stream.of(1,2,3).mapMulti((Integer x,Consumer<Object> c)->{if(x!=2)c.accept(x);}).toList()
"b a c".chars().sorted().mapToObj(c->""+(char)c).collect(Collectors.joining())
Stream.of(1,2).map(x->x/0).toList()
Stream.of("a","b").parallel().map(s->s+s).toList()
IntStream.range(0,4).average()+" "+IntStream.empty().max()
((Function<Integer,Integer>)x->x+1).andThen(x->x*2).compose((Integer x)->x-1).apply(5)+" "+((Predicate<String>)String::isEmpty).negate().or(s->true).test("")+" "+BinaryOperator.minBy(Comparator.<Integer>naturalOrder()).apply(2,1)
Stream.of("a,b","c").map(s->s.split(",")).flatMap(Arrays::stream).collect(Collectors.toUnmodifiableList())
Stream.of(1,2,3,4,5,6).collect(Collectors.teeing(Collectors.counting(),Collectors.summingInt(x->x),(a,b)->a+"/"+b))`))],
dates: [tries(L(`LocalDate.of(2024,1,31).plusMonths(1)+" "+LocalDate.of(2024,2,29).getDayOfWeek()+" "+LocalDate.of(2023,12,25).getDayOfYear()+" "+LocalDate.of(2023,3,1).isLeapYear()+LocalDate.parse("2024-05-06").getMonth()
java.time.temporal.ChronoUnit.DAYS.between(LocalDate.of(2024,1,1),LocalDate.of(2024,12,25))
Period.between(LocalDate.of(2000,5,20),LocalDate.of(2024,1,1))
Duration.ofMinutes(135)+" "+Duration.ofSeconds(3661).toMinutes()
LocalTime.of(9,5).plusHours(20)+" "+LocalDateTime.of(2024,1,1,10,0)
LocalDate.of(2023,2,30)
LocalDate.of(2024,3,9).format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy"))
LocalDate.of(2024,3,9).format(java.time.format.DateTimeFormatter.ofPattern("d MMM yyyy, EEEE"))
DayOfWeek.MONDAY.plus(8)+" "+Month.of(2)+" "+Year.isLeap(1900)+" "+LocalDate.of(2024,1,1).compareTo(LocalDate.of(2023,1,1))+LocalDate.MIN.isBefore(LocalDate.MAX)`))],
classes: [J(`static int c=0; static {System.out.println("static");} {System.out.println("inst");} Main(){this(1); System.out.println("ctor");} Main(int x){System.out.println("ctor"+x);} class In{int v=c+++5;} static class Sh{double area(){return 0;} String nm="Sh";} static class Ci extends Sh{double r=2; String nm="Ci"; double area(){return Math.PI*r*r;}} interface G{default String hi(){return "hi "+nm();} String nm(); static G of(String s){return ()->s;}} static int f(){try{return 1;}finally{System.out.println("fin");}} static int g(int n){if(n==0)throw new ArithmeticException("neg"); return n;} static class My extends Exception{int code; My(String m,int c){super(m);code=c;}} sealed interface S permits X,Y{} record X(int a) implements S{X{if(a<0)throw new IllegalArgumentException("neg");}} record Y(String b,int... z) implements S{static int k=3; int t(){return z.length+k;}} static String d(Object o){return switch(o){case null->"nul"; case X(int a) when a>5->"bigX"+a; case X x->"x"+x.a(); case Y y->"y"+y.t(); case int[] q->"arr"+q.length; case String s->"s"+s; default->o.getClass().getName();};}\n` + m(`new Main(); Main q=new Main(3); In i=q.new In(); System.out.println(i.v+" "+c); Sh s=new Ci(); System.out.println(s.area()+s.nm+((Ci)s).nm+(s instanceof Ci)); System.out.println(G.of("bob").hi()+f()); try{g(0);}catch(ArithmeticException|NullPointerException e){System.out.println(e);}finally{System.out.println("F");} try{throw new My("m",7);}catch(My e){System.out.println(e.code+e.getMessage()+e+e.getCause());} try{try{g(0);}catch(Exception e){throw new RuntimeException("wrap",e);}}catch(RuntimeException e){System.out.println(e.getCause()+" "+e+" "+new RuntimeException(new My("z",1)).getMessage());} for(Object o:new Object[]{null,new X(3),new X(9),new Y("b",1,2),new int[4],"t",5,2.5,'c',new ArrayList<>()}) System.out.println(d(o)); try{new X(-1);}catch(IllegalArgumentException e){System.out.println(e.getMessage());} Object an=new Object(){public String toString(){return "anon";}}; System.out.println(an+" "+an.getClass().getName()+" "+an.getClass().getSimpleName()+"|"); int x=10; x+=x++ + ++x; System.out.println(x); int y=x>5?x<30?1:2:3; System.out.println(y); String w="two"; switch(w){case "one","two"->System.out.println("12"); default->System.out.println("no");} int z=switch(y){case 1:yield 10; default:yield 20;}; System.out.println(z); long big=1; for(int k=0;k<70;k++)big*=3; System.out.println(big); do{z--;}while(z>5); System.out.println(z); StringBuilder sb=new StringBuilder(); for(char ch='a';ch<='e';ch+=2)sb.append(ch); System.out.println(sb); var t="""
   Hi "there"
     x\\
   y
   """; System.out.print(t); int[][] jag={{1},{2,3}}; for(int[] r:jag)for(int v:r)System.out.print(v+" "); System.out.println(jag[1].length); byte b=(byte)(127+1); b+=5; System.out.println(b); char cc=65; cc++; System.out.println(cc+" "+(cc+1)+" "+(int)cc); final int[] cnt={0}; Runnable r=()->cnt[0]++; r.run(); r.run(); System.out.println(cnt[0]); System.out.println(Objects.equals(null,null)+" "+Objects.hash(1,"a")+" "+Objects.requireNonNullElse(null,4)+Objects.toString(null,"d")+" "+new int[0].getClass().getName()+new String[0][0].getClass().getName()+String[].class.getSimpleName()); System.out.println((Object)1.0f+" "+(1>2||3>2&&true)+" "+(5==5.0)+('a'==97)+" "+(0.1+0.2==0.3)); assert 1>2; System.out.println(Integer.class+" "+C2.class+" "+Runnable.class+" "+int.class); Iterable<Integer> itb=()->List.of(1,2).iterator(); for(int v:itb) System.out.print(v); System.out.println(); PrintStream ps=System.out; ps.print('c'); ps.print(1L); ps.print(new char[]{'z'}); ps.println(); ps.println(new char[]{'q','r'}); ps.append("app").append('x').println(1.0f); ps.write(65); ps.println(); StringWriter sw=new StringWriter(); new PrintWriter(sw,true).printf("%d-%s",1,"k"); System.out.println(sw); ByteArrayOutputStream bo=new ByteArrayOutputStream(); new PrintStream(bo).print("héy"); System.out.println(bo.size()+bo.toString());`) + "\nstatic class C2{}")],
};
const scan = [`Scanner s=new Scanner(System.in); int n=s.nextInt(); s.nextLine(); String l=s.nextLine(); System.out.println(n+"["+l+"]"); while(s.hasNext()){ if(s.hasNextInt()) System.out.println("i"+s.nextInt()); else if(s.hasNextDouble()) System.out.println("d"+s.nextDouble()); else if(s.hasNextBoolean()) System.out.println("b"+s.nextBoolean()); else System.out.println("w"+s.next()); } System.out.println(s.hasNextLine()); s.next();`, "5\nhello  world \n3 4.5 true x1 -7 1e3 99999999999 +2\n\n  z\n"];
P.scan1 = [J(m(scan[0])), scan[1]]; P.scan2 = [J(m(`Scanner s=new Scanner(System.in); while(s.hasNextLine()){String l=s.nextLine(); System.out.println(l.length()+"|"+l);}`)), "a\n\n b \r\nlast"]; P.scan3 = [J(m(`Scanner s=new Scanner(System.in); try{s.nextInt();}catch(InputMismatchException e){System.out.println(e+" "+s.next());} System.out.println(s.nextLong()+s.nextBigInteger().toString()+s.nextFloat()); String g=s.next(); System.out.println(g.charAt(0)); s.nextInt();`)), "abc 12 123456789012345678901 1.5 q"]; P.scan4 = [J(m(`Scanner s=new Scanner("a,b,c").useDelimiter(","); while(s.hasNext()) System.out.println(s.next()); Scanner t=new Scanner("10 20\\n30"); System.out.println(t.nextInt()+t.nextInt()+t.nextInt()); t.close(); System.out.println(new Scanner("1,234").nextInt());`)), ""]; P.reader = [J(m(`BufferedReader r=new BufferedReader(new InputStreamReader(System.in)); int n=Integer.parseInt(r.readLine().trim()); StringTokenizer st=new StringTokenizer(r.readLine()); int t=0; while(st.hasMoreTokens()) t+=Integer.parseInt(st.nextToken()); System.out.println(n+" "+t+" "+r.readLine()+" "+(char)r.read()+r.lines().toList()+r.readLine()); System.out.println(System.in.read());`)), "3\n1 2 3\nfoo\nxyz\nq w\n"];
sets.push(P);
}
{
const W = (b) => `import java.util.*;\npublic class Main { public static void main(String[] args) { ${b} } }`; const many = (x) => W(`Random r=new Random(11); for(int i=0;i<1500;i++){ double d=r.nextInt(4)==0?r.nextInt(1000)/10.0:r.nextInt(3)==0?r.nextDouble()*Math.pow(10,r.nextInt(40)-20):r.nextDouble()*100; System.out.println(${x}); }`);
const P = { doubles: W("Random r=new Random(1); for(int i=0;i<4000;i++) System.out.println(Double.longBitsToDouble(r.nextLong()));"), floats: W("Random r=new Random(2); for(int i=0;i<4000;i++) System.out.println(Float.intBitsToFloat(r.nextInt()));"), everyday: W("Random r=new Random(3); for(int i=0;i<4000;i++){ double a=r.nextInt(10000)/100.0,b=r.nextInt(1000)/10.0; System.out.println(a*b+\" \"+a/b+\" \"+(a+b)+\" \"+(float)(a*b)+\" \"+(float)a/(float)b+\" \"+Double.parseDouble(Double.toString(a/b))); }"), sin: many("Math.sin(d)+\" \"+Math.cos(d)"), tan: many("Math.tan(d)+\" \"+Math.atan(d)"), exp: many("Math.exp(d%50)"), log: many("Math.log(d)+\" \"+Math.log10(d)"), pow: many("Math.pow(d,2)+\" \"+Math.pow(d%20,3)+\" \"+Math.pow(1+d%5/100,12)+\" \"+Math.pow(d,0.5)"), sqrt: many("Math.sqrt(d)+\" \"+Math.cbrt(d)+\" \"+Math.hypot(d,3)"), radians: many("Math.toRadians(d)+\" \"+Math.sin(Math.toRadians((int)d))+\" \"+Math.atan2(d,2)") };
sets.push(P);
}
/** [name, code, input] */
export const cases = sets.flatMap((P) => Object.entries(P).filter(([name]) => name !== "exit").map(([name, given]) => [name, ...(typeof given === "string" ? [given, ""] : [given[0], given[1] ?? ""])]));
