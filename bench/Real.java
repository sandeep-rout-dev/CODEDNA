import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import javax.tools.*;

/** Compiles and runs the programs of java.mjs with real Java: java Real.java <folder> <how many> */
public class Real {
    public static void main(String[] args) throws Exception {
        var compiler = ToolProvider.getSystemJavaCompiler();
        var screen = System.out;
        for (int i = 0; i < Integer.parseInt(args[1]); i++) {
            Path folder = Path.of(args[0], String.valueOf(i));
            String main = Files.readString(folder.resolve("main.txt"));
            var out = new ByteArrayOutputStream();
            String[] status = {"timeout"};
            if (compiler.run(null, null, new ByteArrayOutputStream(), "-nowarn", "-d", folder.resolve("out").toString(), folder.resolve(main + ".java").toString()) != 0) status[0] = "not_compiled";
            else {
                System.setOut(new PrintStream(out, true, StandardCharsets.UTF_8));
                System.setIn(new ByteArrayInputStream(Files.readAllBytes(folder.resolve("in.txt"))));
                var thread = new Thread(null, () -> {
                    try (var loader = new URLClassLoader(new URL[] {folder.resolve("out").toUri().toURL()})) {
                        var method = loader.loadClass(main).getDeclaredMethod("main", String[].class);
                        method.setAccessible(true);
                        method.invoke(null, (Object) new String[0]);
                        status[0] = "ok";
                    } catch (java.lang.reflect.InvocationTargetException e) {
                        status[0] = "error";
                    } catch (Throwable e) {
                        status[0] = "unusable";
                    }
                }, "main", 64 << 20);
                thread.setDaemon(true);
                thread.start();
                thread.join(5000);
                System.setOut(screen);
            }
            Files.writeString(folder.resolve("status.txt"), status[0]);
            Files.write(folder.resolve("out.txt"), out.toByteArray());
        }
        System.exit(0);
    }
}
