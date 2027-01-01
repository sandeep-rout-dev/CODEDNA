import java.io.*;
import java.nio.file.*;
import java.util.*;
import org.teavm.compiler.bootstrap.*;
import org.teavm.compiler.bootstrap.tools.*;

/** Puts our classes into the library's archive: java Pack <archive> <folder with classes> <new archive> */
public class Pack {
    public static void main(String[] args) throws Exception {
        Map<String, byte[]> all = new LinkedHashMap<>();
        try (var in = new ArchiveReader(new FileInputStream(args[0]))) {
            for (String name; (name = in.readNext()) != null;) all.put(name, in.readData());
        }
        Path own = Path.of(args[1]);
        int replaced = 0, added = 0;
        try (var files = Files.walk(own)) {
            for (Path file : files.filter(Files::isRegularFile).sorted().toList()) {
                if (all.put(own.relativize(file).toString().replace('\\', '/'), Files.readAllBytes(file)) == null) added++;
                else replaced++;
            }
        }
        try (var out = new ArchiveBuilder(new FileOutputStream(args[2]))) {
            for (var e : all.entrySet()) out.append(e.getKey(), e.getValue());
        }
        System.out.println(replaced + " classes replaced, " + added + " added, " + all.size() + " in all");
    }
}
