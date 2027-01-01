import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Search } from 'lucide-react';
import {
  ASAN_PACKAGE_DOCS,
  LANGUAGE_META,
  type AsanClassDoc,
  type UieLanguage,
} from '../../lib/pdm/asanUieRuntime';

const PACKAGES: Array<'all' | AsanClassDoc['packageName']> = [
  'all',
  'asan.ui',
  'asan.input',
  'asan.output',
  'asan.util',
  'asan.link',
  'asan.redirect',
  'asan.except',
  'asan.mobile',
];

export const AsanPackageDocsPanel: React.FC = () => {
  const [selectedPkg, setSelectedPkg] = useState<'all' | AsanClassDoc['packageName']>('all');
  const [search, setSearch] = useState('');
  const [lang, setLang] = useState<UieLanguage>('java');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ASAN_PACKAGE_DOCS.filter((doc) => {
      if (selectedPkg !== 'all' && doc.packageName !== selectedPkg) return false;
      if (!q) return true;
      return (
        doc.className.toLowerCase().includes(q) ||
        doc.packageName.toLowerCase().includes(q) ||
        doc.summary.toLowerCase().includes(q) ||
        doc.methods.some((m) => m.sig.toLowerCase().includes(q) || m.desc.toLowerCase().includes(q))
      );
    });
  }, [selectedPkg, search]);

  const copyExample = (key: string, code: string) => {
    try {
      void navigator.clipboard.writeText(code);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-600" />
            ASAN Virtual Package Reference
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Complete guide to every <code className="font-mono">asan.*</code> class, including{' '}
            <code className="font-mono">asan.util.Async</code>,{' '}
            <code className="font-mono">asan.util.Delay</code>, 1D/2D Array &amp; Matrix controls, and mobile pairing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search classes or methods..."
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs w-52 focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as UieLanguage)}
            aria-label="Example code language"
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            {LANGUAGE_META.map((l) => (
              <option key={l.id} value={l.id}>
                Examples: {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PACKAGES.map((pkg) => (
          <button
            key={pkg}
            type="button"
            onClick={() => setSelectedPkg(pkg)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border transition whitespace-nowrap ${
              selectedPkg === pkg
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
            }`}
          >
            {pkg === 'all' ? 'All Packages' : pkg}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {filtered.map((doc) => {
          const exampleKey = `${doc.packageName}.${doc.className}`;
          const exampleCode =
            doc.examples[lang] ||
            doc.examples.java ||
            doc.examples.js ||
            doc.examples.python ||
            '';
          const exampleLangLabel = doc.examples[lang]
            ? LANGUAGE_META.find((l) => l.id === lang)?.label
            : doc.examples.java
              ? 'Java (fallback)'
              : doc.examples.js
                ? 'JavaScript (fallback)'
                : 'Python (fallback)';

          return (
            <div
              key={exampleKey}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white font-mono">
                    {doc.className}
                  </h4>
                  <span className="text-[11px] font-mono font-semibold text-blue-600 dark:text-cyan-400">
                    {doc.packageName}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {doc.summary}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                    <tr>
                      <th className="px-2.5 py-1.5 font-semibold">Method / Property</th>
                      <th className="px-2.5 py-1.5 font-semibold">Behavior</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {doc.methods.map((m) => (
                      <tr key={m.sig}>
                        <td className="px-2.5 py-1.5 font-mono text-slate-900 dark:text-slate-100 align-top">
                          {m.sig}
                        </td>
                        <td className="px-2.5 py-1.5 text-slate-600 dark:text-slate-400 align-top">
                          {m.desc}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {exampleCode && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold text-slate-500">
                      Example Usage · {exampleLangLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyExample(exampleKey, exampleCode)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {copiedId === exampleKey ? (
                        <Check className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedId === exampleKey ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-lg bg-slate-950 text-slate-100 p-3 text-[11px] font-mono leading-relaxed">
                    <code>{exampleCode}</code>
                  </pre>
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
            No classes or methods match &ldquo;{search}&rdquo;.
          </div>
        )}
      </div>
    </div>
  );
};
