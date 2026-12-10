# Benchmark harness

Compares CodeDNA with JPlag and Dolos on public datasets. Results and caveats: `../docs/BENCHMARKS.md`.

The datasets and tools are not in this repository. Download them into one folder (see "Reproduce" in BENCHMARKS.md), then:

```
python bench/run.py --data <folder> --out bench/results/final
python bench/confidence.py bench/results/final/results.json
python bench/direction.py --data <folder>
python bench/index_recall.py --data <folder>
python bench/speed.py --data <folder>
cd bench && python -m pytest
```

Dolos's parsers don't build on Windows without Visual Studio, so `tools.Dolos` runs the official CLI inside WSL Ubuntu with Node 22.
