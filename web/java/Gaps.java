import java.io.*;
import java.lang.classfile.*;
import java.lang.reflect.AccessFlag;
import java.net.URI;
import java.nio.file.*;
import java.util.*;
import org.teavm.compiler.bootstrap.*;

/**
 * What real Java has and our library lacks, so that the Code Tester can say "can't be run here" instead of
 * "did not compile": java Gaps <sdk.bin> <gaps.json>. Run with the real JDK that the library follows.
 */
public class Gaps {
    static final Map<String, ClassModel> ours = new HashMap<>(), real = new TreeMap<>();

    static String erased(MethodModel m) {
        String d = m.methodType().stringValue();
        return m.methodName().stringValue() + d.substring(0, d.indexOf(')') + 1);
    }
    /** Everything a class offers, with what it inherits. */
    static Set<String> offers(Map<String, ClassModel> all, String name, Set<String> into, boolean inherited) {
        ClassModel c = all.get(name);
        if (c == null) return into;
        for (MethodModel m : c.methods()) {
            boolean open = m.flags().has(AccessFlag.PUBLIC) || m.flags().has(AccessFlag.PROTECTED);
            if (open && !m.flags().has(AccessFlag.SYNTHETIC) && !(inherited && m.methodName().equalsString("<init>"))) into.add(erased(m));
        }
        for (FieldModel f : c.fields()) if (f.flags().has(AccessFlag.PUBLIC) || f.flags().has(AccessFlag.PROTECTED)) into.add(f.fieldName().stringValue());
        c.superclass().ifPresent(s -> offers(all, s.asInternalName(), into, true));
        c.interfaces().forEach(i -> offers(all, i.asInternalName(), into, true));
        return into;
    }
    static String simple(String internal) { return internal.replace('/', '.').replace('$', '.'); }

    public static void main(String[] args) throws Exception {
        try (var in = new ArchiveReader(new FileInputStream(args[0]))) {
            for (String n; (n = in.readNext()) != null;) {
                byte[] data = in.readData();
                if (n.endsWith(".class") && n.startsWith("java/")) ours.put(n.substring(0, n.length() - 6), ClassFile.of().parse(data));
            }
        }
        Set<String> packages = new TreeSet<>();
        Path modules = FileSystems.getFileSystem(URI.create("jrt:/")).getPath("/modules");
        try (var all = Files.walk(modules)) {
            for (Path p : all.filter(f -> f.toString().endsWith(".class")).toList()) {
                String n = p.subpath(2, p.getNameCount()).toString();
                if (!n.startsWith("java/") && !n.startsWith("javax/")) continue;
                ClassModel c = ClassFile.of().parse(Files.readAllBytes(p));
                if (c.flags().has(AccessFlag.PUBLIC)) real.put(n.substring(0, n.length() - 6), c);
                else if (n.startsWith("java/")) real.putIfAbsent(n.substring(0, n.length() - 6), c);
            }
        }
        Set<String> known = new TreeSet<>();
        ours.keySet().forEach(n -> known.add(n.substring(0, n.lastIndexOf('/'))));
        List<String> classes = new ArrayList<>();
        Map<String, String> members = new TreeMap<>();
        for (var e : real.entrySet()) {
            String n = e.getKey(), pack = n.substring(0, n.lastIndexOf('/'));
            if (!e.getValue().flags().has(AccessFlag.PUBLIC) || n.matches(".*\\$\\d.*")) continue;
            if (!known.contains(pack)) packages.add(simple(pack));
            else if (!ours.containsKey(n)) classes.add(simple(n));
            else {
                Set<String> lacks = offers(real, n, new TreeSet<>(), false), has = offers(ours, n, new TreeSet<>(), false);
                lacks.removeAll(has);
                Set<String> names = new TreeSet<>();
                for (String m : lacks) names.add(m.contains("(") ? m.substring(0, m.indexOf('(')) : m);
                names.remove("<init>");
                if (lacks.stream().anyMatch(m -> m.startsWith("<init>"))) names.add("new");
                if (!names.isEmpty()) members.put(simple(n), String.join(" ", names));
                if (args.length > 2 && n.matches(args[2])) System.out.println(simple(n) + ": " + String.join(" ", lacks));
            }
        }
        StringBuilder out = new StringBuilder("{\"packages\":\"" + String.join(" ", packages) + "\",\n\"classes\":\"" + String.join(" ", classes) + "\",\n\"members\":{\n");
        members.forEach((c, m) -> out.append('"').append(c).append("\":\"").append(m).append("\",\n"));
        out.setLength(out.length() - 2);
        Files.writeString(Path.of(args[1]), out + "\n}}\n");
        System.out.println(packages.size() + " packages, " + classes.size() + " classes and members of " + members.size() + " classes are missing");
    }
}
