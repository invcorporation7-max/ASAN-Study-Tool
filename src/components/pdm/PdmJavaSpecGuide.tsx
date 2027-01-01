import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Code2,
  Copy,
  ListChecks,
  Sparkles,
  Table2,
} from 'lucide-react';

interface PdmJavaSpecGuideProps {
  onOpenProgressTracker: () => void;
  onOpenProgramEditor: () => void;
  onLoadTemplateIntoEditor?: (javaCode: string, className: string) => void;
}

const GOLD_STANDARD_JAVA_TEMPLATE = `import java.util.Scanner;

/**
 * Class NumberAnalyzer analyses integer arrays for practical evaluation,
 * computing sum, average, and even count with validation guards.
 */
public class NumberAnalyzer {
    int[] arr; // Stores input integer array elements
    int n;     // Stores count of integers to evaluate

    /**
     * Parameterized constructor initializing size and array storage
     */
    public NumberAnalyzer(int nn) {
        n = nn;
        arr = new int[n];
    }

    // Method to validate positive array size
    public boolean isValid() {
        return n > 0 && n <= 100;
    }

    // Method to accept integer values from standard input
    public void accept(Scanner sc) {
        for (int i = 0; i < n; i++) {
            arr[i] = sc.nextInt(); // Read each array element
        }
    }

    // Method to compute and print sum and even count
    public void displayReport() {
        int sum = 0;   // Accumulates total sum
        int even = 0;  // Counts even integers
        for (int i = 0; i < n; i++) {
            sum += arr[i];
            if (arr[i] % 2 == 0) {
                even++;
            }
        }
        System.out.println("Sum = " + sum);
        System.out.println("Even Count = " + even);
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in); // Input stream reader
        int size = sc.nextInt();
        NumberAnalyzer obj = new NumberAnalyzer(size);
        if (!obj.isValid()) {
            System.out.println("Invalid size");
            System.exit(0);
        }
        obj.accept(sc);
        obj.displayReport();
    }
}`;

const MANDATORY_RULES = [
  {
    code: 'RULE 01',
    title: 'Minimum 5 Comments',
    body: 'Full Java (and Python) source code must include at least 5 comments (/** ... */, /* ... */, or //) before Source Code can be marked DONE. Comments also improve both VDT descriptions and generated Algorithm prose.',
  },
  {
    code: 'RULE 02',
    title: 'All Variables Defined in VDT',
    body: 'Every declared class field, constructor parameter, method parameter, local variable, and loop counter must appear in the VDT with a non-blank Name, Data Type, and Description before VDT can be marked DONE.',
  },
  {
    code: 'RULE 03',
    title: 'Optional Imported Objects',
    body: 'Imported library instances such as Scanner or BufferedReader are not compulsorily required. Auto-Update VDT detects them automatically and asks which ones you want to include.',
  },
];

const JAVA_CONSTRUCT_ROWS = [
  {
    construct: 'Class & Data Members',
    how: 'Grouped under Global variables for class X:. Automatically tags 1D arrays ({1D - Array}), 2D arrays ({2D - Array}), and objects ({OBJECT}).',
    pattern: 'int[][] arr; int m;',
  },
  {
    construct: 'Constructors (Default / Parameterized)',
    how: 'Parameters grouped under Local variables for constructor X(...):. Moderate Algorithm summarizes field assignments and array allocations in prose.',
    pattern: 'SymmetricMatrix(int mm) { ... }',
  },
  {
    construct: 'Member Methods & Helper Calls',
    how: 'Each method gets its own VDT group header and a clean sequential step in Moderate Algorithm. Method comments are reused as purpose descriptions when called from main() or other methods.',
    pattern: 'void fillarray() // Method to ...',
  },
  {
    construct: 'Loops (for, nested for, while, do-while)',
    how: 'Detects outer/inner loop counters (i, j), exact ranges (e.g. 0 to m - 1), matrix input/printing, early returns, and accumulators (+=).',
    pattern: 'for (int i = 0; i < m; i++)',
  },
  {
    construct: 'Conditionals & Validation Guards',
    how: 'Converts if / if-else (including System.exit(0) guards and if (obj.isValid()) checks) into true Decision Diamonds in the Flowchart and clear conditional branches in Algorithm.',
    pattern: 'if (!isValid()) { System.exit(0); }',
  },
  {
    construct: 'Superclass / Subclass & Multi-Class',
    how: 'Separate-per-class VDT, Algorithm, and Flowchart tabs support extends inheritance chains, super(...) constructor chaining, and multi-class driver programs.',
    pattern: 'class Dog extends Animal',
  },
  {
    construct: 'Console I/O & Main Entry',
    how: 'Extracts Scanner, BufferedReader, System.out.print/println, and runs multi-class main(String[] args) in the Sandboxed Java VM or Interactive Console Terminal.',
    pattern: 'public static void main(String[] args)',
  },
];

const VDT_PRIORITY_STEPS = [
  {
    rank: '01',
    title: 'Javadoc Comments (/** ... */)',
    detail: 'Multi-line or single-line Javadoc blocks placed directly above class fields, constructors, or methods take highest precedence for VDT descriptions.',
  },
  {
    rank: '02',
    title: 'Single-Line Comments (Same / Above / Below)',
    detail: 'Inline // comments on the declaration line, immediately above it, or on the next statement are matched cleanly to the declared identifier.',
  },
  {
    rank: '03',
    title: 'Built-In Smart Defaults',
    detail: 'Standard ISC/ICSE loop indices, counters, accumulators, and Scanner/object helpers inherit crisp academic descriptions automatically when comments are omitted.',
  },
  {
    rank: '04',
    title: 'Amber Blank Highlight',
    detail: 'Any variable still lacking a Data Type or Description is highlighted in amber inside Section 05 so you can fill it before exporting to PDF.',
  },
];

const SMART_DEFAULT_ROWS = [
  { name: 'i', type: 'int', desc: 'Outer loop counter variable' },
  { name: 'j', type: 'int', desc: 'Inner loop counter variable' },
  { name: 'k', type: 'int', desc: 'Auxiliary index / loop counter variable' },
  { name: 'obj', type: '{OBJECT}', desc: 'Class object instance used to invoke member methods' },
  { name: 'sc / br', type: '{OBJECT}', desc: 'Input reader object for standard console input' },
  { name: 'sum / count', type: 'int / double', desc: 'Accumulator / frequency counter variable' },
];

const DEPTH_CARDS = [
  {
    title: 'Low Depth',
    mode: 'Offline · No AI',
    detail:
      'Produces high-level program phase summaries (declaration, input, computation, display) instantly on-device with minimal flowchart nodes.',
  },
  {
    title: 'Moderate Depth',
    mode: 'Offline · Recommended',
    detail:
      'Parses AST structure per class, constructor, method call, loop bound, and conditional branch into exam-ready academic prose and true Decision Diamonds.',
  },
  {
    title: 'High Depth',
    mode: 'AI · Confirmed',
    detail:
      'Deep semantic algorithm & flowchart synthesis with strict safety limits: 12,000-char source cap, 15s cooldown between runs, and up to 5 runs per 15 minutes.',
  },
];

const IDE_LEGEND_ITEMS = [
  { label: 'Data Types', sample: 'int, boolean, String', cls: 'text-cyan-700 dark:text-cyan-300' },
  { label: 'Keywords', sample: 'public, class, for, if, return', cls: 'text-violet-700 dark:text-violet-300' },
  { label: 'Methods', sample: 'accept(), displayReport()', cls: 'text-blue-700 dark:text-blue-300' },
  { label: 'Strings', sample: '"Sum = "', cls: 'text-emerald-700 dark:text-emerald-300' },
  { label: 'Numbers', sample: '0, 100, 2', cls: 'text-amber-700 dark:text-amber-300' },
  { label: 'Comments / Javadoc', sample: '/** ... */ · // ...', cls: 'text-slate-500 dark:text-slate-400' },
];

const OFFLINE_LIMITS = [
  'Ternary operators (? :) and nested lambda/stream expressions flatten into single process steps offline; split complex ternaries into standard if-else blocks for Decision Diamonds.',
  'Switch fall-through without explicit break statements groups adjacent case bodies; prefer clear if / else if chains or switch blocks with break.',
  'Recursion depth and runtime polymorphism across reflection/dynamic interfaces may require manual polish in Section 03 prose.',
  'Imported third-party utility libraries outside java.util / java.io are tagged as {OBJECT} in VDT until refined in Section 05.',
];

export const PdmJavaSpecGuide: React.FC<PdmJavaSpecGuideProps> = ({
  onOpenProgressTracker,
  onOpenProgramEditor,
  onLoadTemplateIntoEditor,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(GOLD_STANDARD_JAVA_TEMPLATE);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>Documentation</span>
              <span aria-hidden="true">·</span>
              <span className="text-blue-600 dark:text-cyan-400">Java Specification &amp; Requirements</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-700 dark:text-slate-200">Computer Lab</span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Java Documentation Guide
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Exact Java patterns, comment conventions, and requirements that Computer Lab documents with 100% accuracy across Source Code, Variable Declaration Table (VDT), Algorithm, and Flowchart.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenProgressTracker}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-500 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <ListChecks className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
              Progress Tracker
            </button>
            <button
              type="button"
              onClick={onOpenProgramEditor}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Code2 className="h-3.5 w-3.5" />
              Open Program Editor
            </button>
          </div>
        </div>

        {/* 1. Mandatory Requirements in Computer Lab */}
        <div className="space-y-3">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
            1. Mandatory Requirements in Computer Lab
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {MANDATORY_RULES.map((rule) => (
              <div
                key={rule.code}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-1.5"
              >
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-cyan-400">
                  {rule.code}
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {rule.title}
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {rule.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Java Code Perfectly Documented by Computer Lab */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          2. Java Code Perfectly Documented by Computer Lab
        </h2>
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3.5 font-semibold w-1/4">Java Construct</th>
                <th className="py-2.5 px-3.5 font-semibold w-1/2">How Computer Lab Documents It</th>
                <th className="py-2.5 px-3.5 font-semibold w-1/4">Recommended Pattern</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {JAVA_CONSTRUCT_ROWS.map((row) => (
                <tr key={row.construct} className="align-top hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-3.5 font-semibold text-slate-900 dark:text-slate-100">
                    {row.construct}
                  </td>
                  <td className="py-3 px-3.5 text-slate-600 dark:text-slate-300 leading-relaxed">
                    {row.how}
                  </td>
                  <td className="py-3 px-3.5 font-mono text-[11px] text-blue-700 dark:text-cyan-300">
                    {row.pattern}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. VDT Comment Priority & Smart Defaults */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Table2 className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
          3. VDT Comment Priority &amp; Smart Defaults
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {VDT_PRIORITY_STEPS.map((st) => (
            <div
              key={st.rank}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-1.5"
            >
              <div className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
                Priority {st.rank}
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">{st.title}</div>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                {st.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
            Built-In Smart Variable Defaults
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2 px-3 font-semibold">Variable Name</th>
                  <th className="py-2 px-3 font-semibold">Detected Data Type</th>
                  <th className="py-2 px-3 font-semibold">Auto-Filled VDT Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {SMART_DEFAULT_ROWS.map((row) => (
                  <tr key={row.name}>
                    <td className="py-2 px-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {row.name}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-blue-700 dark:text-cyan-300">
                      {row.type}
                    </td>
                    <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{row.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 4. Choosing Algorithm & Flowchart Depth */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
          4. Choosing Algorithm &amp; Flowchart Depth
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {DEPTH_CARDS.map((card) => (
            <div
              key={card.title}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">{card.title}</span>
                <span className="font-mono text-[10px] font-semibold text-blue-600 dark:text-cyan-400">
                  {card.mode}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {card.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Gold-Standard Java Template & Offline Limits */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              5. Gold-Standard Java Template (<span className="font-mono">NumberAnalyzer.java</span>)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Passes Rule 01–03, extracts structured VDT groups, builds Decision Diamond flowcharts, and executes cleanly in the Sandboxed VM.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyTemplate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-500 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Copied Template
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Java Template
                </>
              )}
            </button>
            {onLoadTemplateIntoEditor && (
              <button
                type="button"
                onClick={() =>
                  onLoadTemplateIntoEditor(GOLD_STANDARD_JAVA_TEMPLATE, 'NumberAnalyzer')
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Use in Editor
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* IDE Highlight Legend */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-[11px]">
          <span className="font-semibold text-slate-700 dark:text-slate-300">IDE Highlight Legend:</span>
          {IDE_LEGEND_ITEMS.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              <span className={`font-semibold ${item.cls}`}>{item.label}</span>
              <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                ({item.sample})
              </span>
            </span>
          ))}
        </div>

        <pre className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-4 font-mono text-[11.5px] leading-relaxed">
          <code>{GOLD_STANDARD_JAVA_TEMPLATE}</code>
        </pre>

        {/* Offline Parser Limits */}
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Patterns That May Need Manual Polish (Offline Parser Limits)</span>
          </div>
          <ul className="list-disc pl-5 space-y-1 text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
            {OFFLINE_LIMITS.map((lim) => (
              <li key={lim}>{lim}</li>
            ))}
          </ul>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
          <span>Computer Lab · Java Documentation Guide · Creator: Arham Imam</span>
          <button
            type="button"
            onClick={onOpenProgramEditor}
            className="font-sans font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
          >
            Jump to Section 02 Code Editor -&gt;
          </button>
        </div>
      </section>
    </div>
  );
};
