import type {
  AutoDetectCompletionPrefs,
  IdeOutputFormat,
  PDMWorkspace,
  PrintExportSpecs,
  ProgramQuestionItem,
  ProgrammingLanguage,
  StatusFieldKey,
  TaskStatus,
} from '../../types/pdm';
import { getHydratedWorkspaceState, saveWorkspaceStateToDb } from '../workspaceStateSync';

const WORKSPACE_KEY_PREFIX = 'asan_pdm_workspaces_v1_';
const AUTODETECT_KEY_PREFIX = 'asan_pdm_autodetect_v1_';
const PRINTSPECS_KEY_PREFIX = 'asan_pdm_printspecs_v1_';

export const DEFAULT_AUTO_DETECT_PREFS: AutoDetectCompletionPrefs = {
  enabled: false,
  vdt: true,
  output: true,
  comments: true,
};

export const DEFAULT_PRINT_EXPORT_SPECS: PrintExportSpecs = {
  includeProgressIndex: true,
  includeQuestionImages: true,
  includeQuestionText: true,
  includeProgram: true,
  includeAlgorithm: true,
  includeFlowchart: true,
  includeVdt: true,
  includeOutputExecuted: true,
  includeOutputManual: true,
  includeOutputScreenshots: true,
  includeComments: true,
  excludedItemIds: [],
};

export function defaultFormatForLanguage(lang: ProgrammingLanguage): IdeOutputFormat {
  if (lang === 'python') return 'idle';
  if (lang === 'qbasic') return 'qb64';
  return 'bluej';
}

export function createEmptyStatuses(): Record<StatusFieldKey, TaskStatus> {
  return {
    question: 'PENDING',
    algorithm: 'PENDING',
    flowchart: 'PENDING',
    sourceCode: 'PENDING',
    vdt: 'PENDING',
    output: 'PENDING',
    comments: 'PENDING',
  };
}

export function createStarterQuestionItem(
  slNo: number,
  language: ProgrammingLanguage = 'java'
): ProgramQuestionItem {
  const now = new Date().toISOString();
  if (language === 'python') {
    const clsId = `cls-${Date.now()}-py`;
    return {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      slNo,
      language: 'python',
      architecture: 'single',
      classes: [{ id: clsId, name: 'PrimePalindrome', role: 'standalone' }],
      algorithmMode: 'single',
      statuses: {
        question: 'DONE',
        algorithm: 'PENDING',
        flowchart: 'PENDING',
        sourceCode: 'DONE',
        vdt: 'PENDING',
        output: 'PENDING',
        comments: 'PENDING',
      },
      questionText:
        'Write a Python program to input a positive integer between 10 and 5000 and check whether it is a Prime Palindrome number.',
      questionNotes: 'Reject out-of-range numbers gracefully with a clear message.',
      questionImages: [],
      sharedAlgorithm: '',
      sharedBlocks: [],
      flowchartNodes: [],
      outputText: '',
      outputImages: [],
      sampleInputText: '131',
      commentsText: 'Checks primality up to sqrt(n) and string reversal for palindrome symmetry.',
      preferredOutputFormat: 'idle',
      executedOutput: null,
      managedFiles: [],
      terminalProjectName: 'PrimeLab',
      programsByClass: {
        [clsId]: `# Check whether a number is Prime Palindrome\ndef is_prime(n):\n    if n < 2:\n        return False\n    d = 2\n    while d * d <= n:\n        if n % d == 0:\n            return False\n        d += 1\n    return True\n\ndef is_palindrome(n):\n    s = str(n)\n    return s == s[::-1]\n\ndef main():\n    # Read candidate integer\n    num = int(input("Enter a number (10 - 5000): "))\n    if num < 10 or num > 5000:\n        print("Out of range!")\n        return\n    # Evaluate prime and palindrome criteria\n    if is_prime(num) and is_palindrome(num):\n        print(num, "is a Prime Palindrome.")\n    else:\n        print(num, "is NOT a Prime Palindrome.")\n\nif __name__ == "__main__":\n    main()\n`,
      },
      vdtByClass: { [clsId]: [] },
      algorithmsByClass: { [clsId]: '' },
      blocksByClass: { [clsId]: [] },
      updatedAt: now,
    };
  }

  if (language === 'qbasic') {
    const clsId = `cls-${Date.now()}-qb`;
    return {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      slNo,
      language: 'qbasic',
      architecture: 'single',
      classes: [{ id: clsId, name: 'ArmstrongCheck', role: 'standalone' }],
      algorithmMode: 'single',
      statuses: {
        question: 'DONE',
        algorithm: 'PENDING',
        flowchart: 'PENDING',
        sourceCode: 'DONE',
        vdt: 'PENDING',
        output: 'PENDING',
        comments: 'PENDING',
      },
      questionText:
        'Write a QBasic program to accept a three-digit integer and test whether it is an Armstrong number (sum of cubes of digits equals the number).',
      questionNotes: 'Standard ICSE Class 8/9 QBasic practical.',
      questionImages: [],
      sharedAlgorithm: '',
      sharedBlocks: [],
      flowchartNodes: [],
      outputText: '',
      outputImages: [],
      sampleInputText: '153',
      commentsText: 'Extracts digits with MOD 10 and integer division.',
      preferredOutputFormat: 'qb64',
      executedOutput: null,
      managedFiles: [],
      terminalProjectName: 'ArmstrongQB64',
      programsByClass: {
        [clsId]: `REM Armstrong Number Checker\nCLS\nINPUT "Enter an integer: ", n\ntemp = n\nsum = 0\nREM Loop through digits\nWHILE temp > 0\n    d = temp MOD 10\n    sum = sum + (d * d * d)\n    temp = INT(temp / 10)\nWEND\nREM Display verdict\nIF sum = n THEN\n    PRINT n; "is an Armstrong number"\nELSE\n    PRINT n; "is not an Armstrong number"\nEND IF\nEND\n`,
      },
      vdtByClass: { [clsId]: [] },
      algorithmsByClass: { [clsId]: '' },
      blocksByClass: { [clsId]: [] },
      updatedAt: now,
    };
  }

  // Default: Java ICSE/ISC Symmetric Matrix
  const clsId = `cls-${Date.now()}-java`;
  return {
    id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    slNo,
    language: 'java',
    architecture: 'single',
    classes: [{ id: clsId, name: 'SymMatrix', role: 'standalone' }],
    algorithmMode: 'single',
    statuses: {
      question: 'DONE',
      algorithm: 'PENDING',
      flowchart: 'PENDING',
      sourceCode: 'DONE',
      vdt: 'PENDING',
      output: 'PENDING',
      comments: 'PENDING',
    },
    questionText:
      'Write a Java program to declare a square matrix A[M][M] of order M where 2 < M < 10. Accept elements from the user, display the matrix, and check whether the matrix is Symmetric along with the sum of left and right diagonals.',
    questionNotes: 'ISC Computer Science Practical Sample Question.',
    questionImages: [],
    sharedAlgorithm: '',
    sharedBlocks: [],
    flowchartNodes: [],
    outputText: '',
    outputImages: [],
    sampleInputText: '3\n1\n2\n3\n2\n4\n5\n3\n5\n6',
    commentsText: 'Checks symmetry A[i][j] == A[j][i] and accumulates primary & secondary diagonal totals.',
    preferredOutputFormat: 'bluej',
    executedOutput: null,
    managedFiles: [],
    terminalProjectName: 'MatrixProject',
    programsByClass: {
      [clsId]: `import java.util.*;

public class SymMatrix {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in); // Scanner for console input
        System.out.print("Enter matrix order M (between 3 and 9): ");
        int m = sc.nextInt(); // Order of square matrix
        if (m <= 2 || m >= 10) {
            System.out.println("SIZE OUT OF RANGE");
            return;
        }
        int[][] a = new int[m][m]; // Square 2D array
        int leftDiag = 0; // Primary diagonal sum
        int rightDiag = 0; // Secondary diagonal sum
        boolean sym = true; // Symmetry flag

        // Accept matrix elements row by row
        for (int i = 0; i < m; i++) {
            for (int j = 0; j < m; j++) {
                a[i][j] = sc.nextInt();
            }
        }

        System.out.println("ORIGINAL MATRIX:");
        for (int i = 0; i < m; i++) {
            for (int j = 0; j < m; j++) {
                System.out.print(a[i][j] + "\t");
                if (a[i][j] != a[j][i]) {
                    sym = false;
                }
                if (i == j) leftDiag += a[i][j];
                if (i + j == m - 1) rightDiag += a[i][j];
            }
            System.out.println();
        }

        if (sym) {
            System.out.println("THE GIVEN MATRIX IS SYMMETRIC");
        } else {
            System.out.println("THE GIVEN MATRIX IS NOT SYMMETRIC");
        }
        System.out.println("SUM OF LEFT DIAGONAL = " + leftDiag);
        System.out.println("SUM OF RIGHT DIAGONAL = " + rightDiag);
    }
}
`,
    },
    vdtByClass: { [clsId]: [] },
    algorithmsByClass: { [clsId]: '' },
    blocksByClass: { [clsId]: [] },
    updatedAt: now,
  };
}

export function createDefaultWorkspaces(): PDMWorkspace[] {
  const now = new Date().toISOString();
  const q1 = createStarterQuestionItem(1, 'java');
  const q2 = createStarterQuestionItem(2, 'python');
  const q3 = createStarterQuestionItem(3, 'qbasic');
  return [
    {
      id: `ws-${Date.now()}`,
      name: 'ISC & ICSE Practical Record',
      description: 'Java, Python & QBasic practical programs, algorithms, flowcharts & VDTs.',
      terminalUsername: 'Student',
      createdAt: now,
      updatedAt: now,
      activeItemId: q1.id,
      items: [q1, q2, q3],
    },
  ];
}

export function loadWorkspaces(userKey: string): PDMWorkspace[] {
  const hydrated = getHydratedWorkspaceState<PDMWorkspace[]>(userKey, 'pdm_workspaces');
  if (Array.isArray(hydrated) && hydrated.length > 0) {
    return hydrated;
  }
  try {
    const raw = localStorage.getItem(`${WORKSPACE_KEY_PREFIX}${userKey || 'guest'}`);
    if (!raw) {
      const defaults = createDefaultWorkspaces();
      try {
        localStorage.setItem(
          `${WORKSPACE_KEY_PREFIX}${userKey || 'guest'}`,
          JSON.stringify(defaults)
        );
      } catch {
        // ignore storage quota overflow
      }
      return defaults;
    }
    const parsed = JSON.parse(raw) as PDMWorkspace[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore corrupted cache
  }
  return createDefaultWorkspaces();
}

export function saveWorkspaces(userKey: string, workspaces: PDMWorkspace[]): void {
  try {
    localStorage.setItem(
      `${WORKSPACE_KEY_PREFIX}${userKey || 'guest'}`,
      JSON.stringify(workspaces)
    );
  } catch {
    // ignore storage quota overflow
  }
  saveWorkspaceStateToDb(userKey, 'pdm_workspaces', workspaces);
}

export function saveWorkspace(userKey: string, workspace: PDMWorkspace): PDMWorkspace[] {
  const list = loadWorkspaces(userKey);
  const idx = list.findIndex((w) => w.id === workspace.id);
  const next =
    idx >= 0
      ? list.map((w, i) => (i === idx ? workspace : w))
      : [...list, workspace];
  saveWorkspaces(userKey, next);
  return next;
}

export function deleteWorkspace(userKey: string, workspaceId: string): PDMWorkspace[] {
  const list = loadWorkspaces(userKey).filter((w) => w.id !== workspaceId);
  const finalList = list.length > 0 ? list : createDefaultWorkspaces();
  saveWorkspaces(userKey, finalList);
  return finalList;
}

export function loadAutoDetectPrefs(userKey: string): AutoDetectCompletionPrefs {
  try {
    const raw = localStorage.getItem(`${AUTODETECT_KEY_PREFIX}${userKey || 'guest'}`);
    if (!raw) return { ...DEFAULT_AUTO_DETECT_PREFS };
    const parsed = JSON.parse(raw) as Partial<AutoDetectCompletionPrefs>;
    return {
      enabled: parsed.enabled === true,
      vdt: parsed.vdt !== false,
      output: parsed.output !== false,
      comments: parsed.comments !== false,
    };
  } catch {
    return { ...DEFAULT_AUTO_DETECT_PREFS };
  }
}

export function saveAutoDetectPrefs(userKey: string, prefs: AutoDetectCompletionPrefs): void {
  try {
    localStorage.setItem(`${AUTODETECT_KEY_PREFIX}${userKey || 'guest'}`, JSON.stringify(prefs));
  } catch {
    // ignore
  }
  saveWorkspaceStateToDb(userKey, 'pdm_autodetect_prefs', prefs);
}

export function loadPrintSpecs(userKey: string): PrintExportSpecs {
  try {
    const raw = localStorage.getItem(`${PRINTSPECS_KEY_PREFIX}${userKey || 'guest'}`);
    if (!raw) return { ...DEFAULT_PRINT_EXPORT_SPECS };
    const parsed = JSON.parse(raw) as Partial<PrintExportSpecs>;
    return {
      ...DEFAULT_PRINT_EXPORT_SPECS,
      ...parsed,
      excludedItemIds: Array.isArray(parsed.excludedItemIds) ? parsed.excludedItemIds : [],
    };
  } catch {
    return { ...DEFAULT_PRINT_EXPORT_SPECS };
  }
}

export function savePrintSpecs(userKey: string, specs: PrintExportSpecs): void {
  try {
    localStorage.setItem(`${PRINTSPECS_KEY_PREFIX}${userKey || 'guest'}`, JSON.stringify(specs));
  } catch {
    // ignore
  }
  saveWorkspaceStateToDb(userKey, 'pdm_print_specs', specs);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportWorkspacesXml(workspaces: PDMWorkspace[]): string {
  const jsonPayload = escapeXml(JSON.stringify(workspaces));
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<pdmBackup version="v1.12" exportedAt="${new Date().toISOString()}">`,
    `  <workspaceCount>${workspaces.length}</workspaceCount>`,
    `  <payloadJson>${jsonPayload}</payloadJson>`,
    '</pdmBackup>',
  ].join('\n');
}

export function importWorkspacesFromText(raw: string): PDMWorkspace[] {
  const trimmed = raw.trim();
  let jsonText = trimmed;
  if (trimmed.startsWith('<?xml') || trimmed.startsWith('<pdmBackup')) {
    const match = trimmed.match(/<payloadJson>([\s\S]*?)<\/payloadJson>/i);
    if (!match) {
      throw new Error('XML backup does not contain a valid <payloadJson> block.');
    }
    jsonText = match[1]
      .replace(/&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&gt;/g, '>')
      .replace(/&lt;/g, '<')
      .replace(/&amp;/g, '&');
  }
  const parsed = JSON.parse(jsonText);
  const arr = Array.isArray(parsed) ? parsed : parsed?.workspaces;
  if (!Array.isArray(arr) || arr.length === 0) {
    throw new Error('No valid Computer Lab workspaces found in backup file.');
  }
  return arr as PDMWorkspace[];
}
