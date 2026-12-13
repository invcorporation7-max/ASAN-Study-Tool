import { apiFetch } from '../api';
import type {
  AlgoTier,
  AlgorithmMode,
  FlowchartNode,
  FlowchartShape,
  ProgramQuestionItem,
  ProgrammingLanguage,
  ScratchBlock,
  ScratchBlockType,
} from '../../types/pdm';

function mkId(prefix = 'blk'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function blocksToAlgorithmText(blocks: ScratchBlock[]): string {
  const lines: string[] = [];
  let stepNo = 1;

  const walk = (list: ScratchBlock[], indent = 0) => {
    const pad = '   '.repeat(indent);
    for (const b of list) {
      if (b.type === 'start') {
        lines.push(`Step ${stepNo++}: Start.`);
        continue;
      }
      if (b.type === 'end') {
        lines.push(`Step ${stepNo++}: Stop.`);
        continue;
      }
      if (b.type === 'if') {
        lines.push(`Step ${stepNo++}: ${pad}If ${b.condition || b.label}, then:`);
        if (b.children?.length) walk(b.children, indent + 1);
        lines.push(`Step ${stepNo++}: ${pad}[End if]`);
        continue;
      }
      if (b.type === 'if-else') {
        lines.push(`Step ${stepNo++}: ${pad}If ${b.condition || b.label}, then:`);
        if (b.children?.length) walk(b.children, indent + 1);
        lines.push(`Step ${stepNo++}: ${pad}Else:`);
        if (b.elseChildren?.length) walk(b.elseChildren, indent + 1);
        lines.push(`Step ${stepNo++}: ${pad}[End if]`);
        continue;
      }
      if (b.type === 'for' || b.type === 'while') {
        lines.push(`Step ${stepNo++}: ${pad}Repeat while (${b.condition || b.label}):`);
        if (b.children?.length) walk(b.children, indent + 1);
        lines.push(`Step ${stepNo++}: ${pad}[End of loop]`);
        continue;
      }
      if (b.type === 'do-while') {
        lines.push(`Step ${stepNo++}: ${pad}Do repeatedly:`);
        if (b.children?.length) walk(b.children, indent + 1);
        lines.push(`Step ${stepNo++}: ${pad}Until not (${b.condition || b.label}).`);
        continue;
      }
      if (b.type === 'function') {
        lines.push(`Step ${stepNo++}: ${pad}Procedure ${b.label}:`);
        if (b.children?.length) walk(b.children, indent + 1);
        lines.push(`Step ${stepNo++}: ${pad}[End procedure]`);
        continue;
      }
      lines.push(`Step ${stepNo++}: ${pad}${b.label}`);
    }
  };

  walk(blocks);
  return lines.join('\n');
}

export function algorithmTextToBlocks(text: string): ScratchBlock[] {
  const rawLines = text.split(/\r?\n/);
  if (rawLines.length === 0) return [];

  const rootBlocks: ScratchBlock[] = [];
  // Stack of active container blocks: { list: ScratchBlock[]; isElse?: boolean }
  const stack: { list: ScratchBlock[]; isElse?: boolean }[] = [{ list: rootBlocks }];

  for (const raw of rawLines) {
    const withoutStep = raw.replace(/^Step\s*\d+\s*[:.)-]?\s*/i, '');
    const clean = withoutStep.trim();
    if (!clean) continue;

    // Check for closing markers
    if (/^\[?\s*(?:end\s*(?:of\s*)?(?:loop|while|for)|next|wend)\s*\]?$/i.test(clean)) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    if (/^\[?\s*end\s*if\s*\]?$/i.test(clean)) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    if (/^\[?\s*end\s*procedure\s*\]?$/i.test(clean)) {
      if (stack.length > 1) stack.pop();
      continue;
    }

    const curList = stack[stack.length - 1].list;

    // Else branch handler
    if (/^else:?$/i.test(clean)) {
      if (stack.length > 1) {
        stack.pop();
      }
      const parentList = stack[stack.length - 1].list;
      const lastIf = parentList[parentList.length - 1];
      if (lastIf && (lastIf.type === 'if' || lastIf.type === 'if-else')) {
        lastIf.type = 'if-else';
        lastIf.elseChildren = [];
        stack.push({ list: lastIf.elseChildren, isElse: true });
      }
      continue;
    }

    const low = clean.toLowerCase();
    let type: ScratchBlockType = 'process';
    let condition: string | undefined;

    if (/^start\b/i.test(low)) {
      type = 'start';
    } else if (/^(stop|end|halt)\b/i.test(low)) {
      type = 'end';
    } else if (/^(input|read|accept|enter|scan)\b/i.test(low)) {
      type = 'input';
    } else if (/^(display|print|output|show)\b/i.test(low)) {
      type = 'output';
    } else if (/^declare\b/i.test(low)) {
      type = 'declare';
    } else if (/^(set|initialize|assign)\b/i.test(low)) {
      type = 'set';
    } else if (/^if\b/i.test(low)) {
      type = 'if';
      condition = clean.replace(/^if\s+/i, '').replace(/,?\s*then:?$/i, '');
      const blk: ScratchBlock = {
        id: mkId(),
        type,
        label: clean,
        condition,
        children: [],
      };
      curList.push(blk);
      stack.push({ list: blk.children! });
      continue;
    } else if (/^(repeat\s*while|while|for)\b/i.test(low)) {
      type = /^for\b/i.test(low) ? 'for' : 'while';
      condition = clean.replace(/^(repeat\s*while|while|for)\s*/i, '').replace(/[:\)]*$/, '').replace(/^\(/, '');
      const blk: ScratchBlock = {
        id: mkId(),
        type,
        label: clean,
        condition,
        children: [],
      };
      curList.push(blk);
      stack.push({ list: blk.children! });
      continue;
    } else if (/^do\s*repeatedly:?$/i.test(low)) {
      type = 'do-while';
      const blk: ScratchBlock = {
        id: mkId(),
        type,
        label: clean,
        children: [],
      };
      curList.push(blk);
      stack.push({ list: blk.children! });
      continue;
    } else if (/^procedure\b/i.test(low)) {
      type = 'function';
      const blk: ScratchBlock = {
        id: mkId(),
        type,
        label: clean.replace(/^procedure\s+/i, '').replace(/:$/, ''),
        children: [],
      };
      curList.push(blk);
      stack.push({ list: blk.children! });
      continue;
    } else if (/^return\b/i.test(low)) {
      type = 'return';
    } else if (/^(call|invoke)\b/i.test(low)) {
      type = 'call';
    }

    curList.push({
      id: mkId(),
      type,
      label: clean,
      ...(condition ? { condition } : {}),
    });
  }

  return rootBlocks;
}

function shapeForBlock(type: ScratchBlockType): FlowchartShape {
  if (type === 'start' || type === 'end') return 'oval';
  if (type === 'input' || type === 'output') return 'parallelogram';
  if (type === 'if' || type === 'if-else' || type === 'for' || type === 'while' || type === 'do-while') {
    return 'diamond';
  }
  if (type === 'call' || type === 'function') return 'subroutine';
  return 'rect';
}

export function blocksToFlowchartNodes(blocks: ScratchBlock[]): FlowchartNode[] {
  const nodes: FlowchartNode[] = [];
  const nodeMap = new Map<string, FlowchartNode>();

  const makeNode = (block: ScratchBlock, label: string, shape: FlowchartShape, x: number, y: number): FlowchartNode => {
    const w = shape === 'diamond' ? 190 : 210;
    const h = shape === 'diamond' ? 74 : 52;
    const node: FlowchartNode = {
      id: `fc-${block.id}-${nodes.length}`,
      blockId: block.id,
      shape,
      label: label.slice(0, 54),
      x,
      y,
      width: w,
      height: h,
      nextIds: [],
    };
    nodes.push(node);
    nodeMap.set(node.id, node);
    return node;
  };

  let curY = 40;
  const centerX = 280;

  const layoutSeq = (list: ScratchBlock[], x: number, startY: number): { entryId: string | null; exitIds: { id: string; edgeLabel?: string }[]; bottomY: number } => {
    let y = startY;
    let entryId: string | null = null;
    let prevExits: { id: string; edgeLabel?: string }[] = [];

    for (const blk of list) {
      if (blk.type === 'comment') continue;

      if (blk.type === 'if' || blk.type === 'if-else') {
        const condNode = makeNode(blk, blk.condition || blk.label, 'diamond', x, y);
        if (!entryId) entryId = condNode.id;
        prevExits.forEach((p) => nodeMap.get(p.id)?.nextIds.push({ to: condNode.id, edgeLabel: p.edgeLabel }));
        y += 105;

        const thenRes = blk.children?.length
          ? layoutSeq(blk.children, x - 140, y)
          : { entryId: null, exitIds: [], bottomY: y };
        if (thenRes.entryId) {
          condNode.nextIds.push({ to: thenRes.entryId, edgeLabel: 'Yes' });
        }

        let elseExits: { id: string; edgeLabel?: string }[] = [{ id: condNode.id, edgeLabel: 'No' }];
        let maxY = thenRes.bottomY;

        if (blk.type === 'if-else' && blk.elseChildren?.length) {
          const elseRes = layoutSeq(blk.elseChildren, x + 150, y);
          if (elseRes.entryId) {
            condNode.nextIds.push({ to: elseRes.entryId, edgeLabel: 'No' });
            elseExits = elseRes.exitIds;
          }
          maxY = Math.max(maxY, elseRes.bottomY);
        }

        const thenExits = thenRes.entryId ? thenRes.exitIds : [{ id: condNode.id, edgeLabel: 'Yes' }];
        prevExits = [...thenExits, ...elseExits];
        y = maxY + 30;
        continue;
      }

      if (blk.type === 'for' || blk.type === 'while') {
        const loopNode = makeNode(blk, blk.condition || blk.label, 'diamond', x, y);
        if (!entryId) entryId = loopNode.id;
        prevExits.forEach((p) => nodeMap.get(p.id)?.nextIds.push({ to: loopNode.id, edgeLabel: p.edgeLabel }));
        y += 102;

        if (blk.children?.length) {
          const bodyRes = layoutSeq(blk.children, x + 145, y);
          if (bodyRes.entryId) {
            loopNode.nextIds.push({ to: bodyRes.entryId, edgeLabel: 'True' });
            bodyRes.exitIds.forEach((ex) => {
              nodeMap.get(ex.id)?.nextIds.push({ to: loopNode.id, edgeLabel: 'Loop' });
            });
          }
          y = bodyRes.bottomY + 25;
        }
        prevExits = [{ id: loopNode.id, edgeLabel: 'False' }];
        continue;
      }

      if (blk.type === 'do-while') {
        const bodyRes = blk.children?.length
          ? layoutSeq(blk.children, x, y)
          : { entryId: null, exitIds: [], bottomY: y };
        if (!entryId && bodyRes.entryId) entryId = bodyRes.entryId;
        if (bodyRes.entryId) {
          prevExits.forEach((p) => nodeMap.get(p.id)?.nextIds.push({ to: bodyRes.entryId!, edgeLabel: p.edgeLabel }));
        }
        y = bodyRes.bottomY + 20;

        const loopNode = makeNode(blk, blk.condition || blk.label, 'diamond', x, y);
        if (!entryId) entryId = loopNode.id;
        bodyRes.exitIds.forEach((ex) => nodeMap.get(ex.id)?.nextIds.push({ to: loopNode.id, edgeLabel: ex.edgeLabel }));
        if (bodyRes.entryId) {
          loopNode.nextIds.push({ to: bodyRes.entryId, edgeLabel: 'True' });
        }
        y += 102;
        prevExits = [{ id: loopNode.id, edgeLabel: 'False' }];
        continue;
      }

      const shape = shapeForBlock(blk.type);
      const node = makeNode(blk, blk.label, shape, x, y);
      if (!entryId) entryId = node.id;
      prevExits.forEach((p) => nodeMap.get(p.id)?.nextIds.push({ to: node.id, edgeLabel: p.edgeLabel }));

      if (blk.type === 'function' && blk.children?.length) {
        y += 82;
        const inner = layoutSeq(blk.children, x, y);
        if (inner.entryId) node.nextIds.push({ to: inner.entryId });
        prevExits = inner.exitIds;
        y = inner.bottomY + 20;
      } else {
        prevExits = [{ id: node.id }];
        y += 82;
      }
    }

    return { entryId, exitIds: prevExits, bottomY: y };
  };

  if (blocks.length > 0) {
    const laid = layoutSeq(blocks, centerX, curY);
    void laid;
  }

  return nodes;
}

function summarizeCondition(cond: string): string {
  return cond
    .replace(/&&/g, ' AND ')
    .replace(/\|\|/g, ' OR ')
    .replace(/!=/g, ' != ')
    .replace(/==/g, ' == ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function generateBlocksOffline(
  code: string,
  language: ProgrammingLanguage,
  tier: 'low' | 'moderate',
  className = 'Main'
): ScratchBlock[] {
  const lines = code.split(/\r?\n/);
  const root: ScratchBlock[] = [
    { id: mkId(), type: 'start', label: `Start ${className}` },
  ];

  const stack: { list: ScratchBlock[]; braceDepth?: number }[] = [{ list: root }];
  const pushBlk = (blk: ScratchBlock) => {
    stack[stack.length - 1].list.push(blk);
  };

  if (language === 'java') {
    let braceDepth = 0;
    let pendingBlockForNextOpenBrace: ScratchBlock | null = null;
    for (const raw of lines) {
      const clean = raw.replace(/\/\/.*$/, '').trim();
      if (!clean || clean.startsWith('import ') || clean.startsWith('package ')) continue;
      if (/^class\s+/.test(clean) || /^public\s+class\s+/.test(clean)) {
        braceDepth += (clean.match(/\{/g) || []).length;
        continue;
      }

      const opens = (clean.match(/\{/g) || []).length;
      if (pendingBlockForNextOpenBrace && opens > 0) {
        braceDepth += opens;
        stack.push({ list: pendingBlockForNextOpenBrace.children!, braceDepth });
        pendingBlockForNextOpenBrace = null;
        if (clean === '{') continue;
      }

      if (clean.startsWith('}')) {
        const closes = (clean.match(/\}/g) || []).length;
        for (let k = 0; k < closes; k++) {
          braceDepth = Math.max(0, braceDepth - 1);
          while (stack.length > 1 && (stack[stack.length - 1].braceDepth ?? 0) > braceDepth) {
            stack.pop();
          }
        }
        if (/else\s*\{?$/.test(clean) && stack.length > 0) {
          const prevList = stack[stack.length - 1].list;
          const lastIf = prevList[prevList.length - 1];
          if (lastIf && (lastIf.type === 'if' || lastIf.type === 'if-else')) {
            lastIf.type = 'if-else';
            lastIf.elseChildren = [];
            if (clean.includes('{')) braceDepth++;
            stack.push({ list: lastIf.elseChildren, braceDepth });
          }
        }
        continue;
      }

      const fnMatch = clean.match(/^(?:public|private|protected)?\s*(?:static\s+)?(?:[A-Za-z_][\w<>\[\]]*\s+)?([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(\{)?/);
      if (fnMatch && !/^(if|for|while|switch|catch)\b/.test(clean)) {
        const fnName = fnMatch[1];
        if (fnName === 'main') {
          braceDepth += opens;
          continue;
        }
        const blk: ScratchBlock = {
          id: mkId(),
          type: 'function',
          label: `Method ${fnName}(${fnMatch[2].trim()})`,
          children: [],
        };
        pushBlk(blk);
        if (fnMatch[3] || opens > 0) {
          braceDepth += opens;
          stack.push({ list: blk.children!, braceDepth });
        } else {
          pendingBlockForNextOpenBrace = blk;
        }
        continue;
      }

      const forMatch = clean.match(/^for\s*\(([^)]+)\)\s*(\{)?(.*)$/);
      if (forMatch) {
        const hasOpen = Boolean(forMatch[2]);
        const trailing = forMatch[3].trim();
        const blk: ScratchBlock = {
          id: mkId(),
          type: 'for',
          label: `For (${summarizeCondition(forMatch[1])})`,
          condition: summarizeCondition(forMatch[1]),
          children: [],
        };
        pushBlk(blk);
        if (hasOpen) {
          braceDepth += opens;
          stack.push({ list: blk.children!, braceDepth });
        } else if (trailing && trailing.endsWith(';')) {
          blk.children!.push({ id: mkId(), type: 'process', label: trailing.slice(0, 48) });
        } else {
          pendingBlockForNextOpenBrace = blk;
        }
        continue;
      }

      const whileMatch = clean.match(/^while\s*\((.+)\)\s*(\{)?(.*)$/);
      if (whileMatch) {
        const hasOpen = Boolean(whileMatch[2]);
        const trailing = whileMatch[3].trim();
        const cond = summarizeCondition(whileMatch[1]);
        const blk: ScratchBlock = {
          id: mkId(),
          type: 'while',
          label: `While ${cond}`,
          condition: cond,
          children: [],
        };
        pushBlk(blk);
        if (hasOpen) {
          braceDepth += opens;
          stack.push({ list: blk.children!, braceDepth });
        } else if (trailing && trailing.endsWith(';')) {
          blk.children!.push({ id: mkId(), type: 'process', label: trailing.slice(0, 48) });
        } else {
          pendingBlockForNextOpenBrace = blk;
        }
        continue;
      }

      const ifMatch = clean.match(/^(?:else\s+)?if\s*\((.+)\)\s*\{?$/);
      if (ifMatch) {
        const cond = summarizeCondition(ifMatch[1]);
        const blk: ScratchBlock = {
          id: mkId(),
          type: 'if',
          label: `If ${cond}`,
          condition: cond,
          children: [],
        };
        pushBlk(blk);
        braceDepth += opens;
        if (opens > 0) stack.push({ list: blk.children!, braceDepth });
        continue;
      }

      if (/^System\.out\.print/.test(clean)) {
        const text = clean.replace(/^System\.out\.print(?:ln)?\s*\(/, '').replace(/\)\s*;$/, '').trim();
        pushBlk({ id: mkId(), type: 'output', label: `Display ${text.slice(0, 44)}` });
        continue;
      }

      if (/\.(nextInt|nextDouble|nextLine|next|readLine)\s*\(/.test(clean)) {
        const v = clean.split('=')[0].replace(/^(int|double|float|String|long|boolean|char)\s+/, '').trim();
        pushBlk({ id: mkId(), type: 'input', label: `Read value into ${v}` });
        continue;
      }

      if (clean.startsWith('return')) {
        pushBlk({ id: mkId(), type: 'return', label: clean.replace(/;$/, '') });
        continue;
      }

      if (tier === 'moderate') {
        if (/^(int|long|double|float|boolean|char|String)\b/.test(clean) && !clean.includes('new Scanner')) {
          pushBlk({ id: mkId(), type: 'declare', label: `Declare ${clean.replace(/;$/, '').slice(0, 44)}` });
        } else if (!clean.includes('new Scanner')) {
          pushBlk({ id: mkId(), type: 'process', label: clean.replace(/;$/, '').slice(0, 48) });
        }
      }
      braceDepth += opens;
    }
  } else if (language === 'python') {
    const indentStack: { indent: number; list: ScratchBlock[] }[] = [{ indent: -1, list: root }];
    for (const raw of lines) {
      const indent = raw.search(/\S/);
      if (indent < 0) continue;
      const clean = raw.replace(/#.*$/, '').trim();
      if (!clean || clean.startsWith('if __name__')) continue;

      while (indentStack.length > 1 && indentStack[indentStack.length - 1].indent >= indent) {
        indentStack.pop();
      }
      const targetList = indentStack[indentStack.length - 1].list;

      if (clean.startsWith('def ')) {
        const fn = clean.replace(/^def\s+/, '').replace(/:$/, '');
        if (fn.startsWith('main(')) continue;
        const blk: ScratchBlock = { id: mkId(), type: 'function', label: `Define ${fn}`, children: [] };
        targetList.push(blk);
        indentStack.push({ indent, list: blk.children! });
      } else if (clean.startsWith('for ')) {
        const cond = clean.replace(/^for\s+/, '').replace(/:$/, '');
        const blk: ScratchBlock = { id: mkId(), type: 'for', label: `For ${cond}`, condition: cond, children: [] };
        targetList.push(blk);
        indentStack.push({ indent, list: blk.children! });
      } else if (clean.startsWith('while ')) {
        const cond = clean.replace(/^while\s+/, '').replace(/:$/, '');
        const blk: ScratchBlock = { id: mkId(), type: 'while', label: `While ${cond}`, condition: cond, children: [] };
        targetList.push(blk);
        indentStack.push({ indent, list: blk.children! });
      } else if (clean.startsWith('if ')) {
        const cond = clean.replace(/^if\s+/, '').replace(/:$/, '');
        const blk: ScratchBlock = { id: mkId(), type: 'if', label: `If ${cond}`, condition: cond, children: [] };
        targetList.push(blk);
        indentStack.push({ indent, list: blk.children! });
      } else if (clean.startsWith('else:')) {
        const last = targetList[targetList.length - 1];
        if (last && (last.type === 'if' || last.type === 'if-else')) {
          last.type = 'if-else';
          last.elseChildren = [];
          indentStack.push({ indent, list: last.elseChildren });
        }
      } else if (/input\s*\(/.test(clean)) {
        const v = clean.split('=')[0].trim();
        targetList.push({ id: mkId(), type: 'input', label: `Input ${v}` });
      } else if (/^print\s*\(/.test(clean)) {
        targetList.push({ id: mkId(), type: 'output', label: `Print ${clean.slice(6, -1).slice(0, 44)}` });
      } else if (clean.startsWith('return')) {
        targetList.push({ id: mkId(), type: 'return', label: clean });
      } else if (tier === 'moderate') {
        targetList.push({ id: mkId(), type: 'process', label: clean.slice(0, 48) });
      }
    }
  } else {
    // QBasic
    for (const raw of lines) {
      const clean = raw.replace(/'.*$/, '').replace(/^\s*REM\b.*$/i, '').trim();
      if (!clean || /^CLS$/i.test(clean) || /^END$/i.test(clean)) continue;
      if (/^(?:LINE\s+)?INPUT\b/i.test(clean)) {
        pushBlk({ id: mkId(), type: 'input', label: clean.slice(0, 46) });
      } else if (/^PRINT\b/i.test(clean)) {
        pushBlk({ id: mkId(), type: 'output', label: `Display ${clean.replace(/^PRINT\s*/i, '').slice(0, 42)}` });
      } else if (/^WHILE\b/i.test(clean)) {
        const cond = clean.replace(/^WHILE\s+/i, '');
        const blk: ScratchBlock = { id: mkId(), type: 'while', label: `While ${cond}`, condition: cond, children: [] };
        pushBlk(blk);
        stack.push({ list: blk.children! });
      } else if (/^FOR\b/i.test(clean)) {
        const cond = clean.replace(/^FOR\s+/i, '');
        const blk: ScratchBlock = { id: mkId(), type: 'for', label: `For ${cond}`, condition: cond, children: [] };
        pushBlk(blk);
        stack.push({ list: blk.children! });
      } else if (/^IF\b.*\bTHEN$/i.test(clean)) {
        const cond = clean.replace(/^IF\s+/i, '').replace(/\s+THEN$/i, '');
        const blk: ScratchBlock = { id: mkId(), type: 'if', label: `If ${cond}`, condition: cond, children: [] };
        pushBlk(blk);
        stack.push({ list: blk.children! });
      } else if (/^ELSE$/i.test(clean)) {
        const parentList = stack.length > 1 ? stack[stack.length - 2].list : root;
        const lastIf = parentList[parentList.length - 1];
        if (lastIf && (lastIf.type === 'if' || lastIf.type === 'if-else')) {
          stack.pop();
          lastIf.type = 'if-else';
          lastIf.elseChildren = [];
          stack.push({ list: lastIf.elseChildren });
        }
      } else if (/^(?:WEND|NEXT|END\s+IF)\b/i.test(clean)) {
        if (stack.length > 1) stack.pop();
      } else if (tier === 'moderate') {
        pushBlk({ id: mkId(), type: 'process', label: clean.slice(0, 48) });
      }
    }
  }

  root.push({ id: mkId(), type: 'end', label: `Stop ${className}` });
  return root;
}

export async function generateAlgorithmForItem(
  item: ProgramQuestionItem,
  tier: AlgoTier,
  mode: AlgorithmMode,
  targetClassId?: string
): Promise<{
  blocks: ScratchBlock[];
  algorithmText: string;
  flowchartNodes: FlowchartNode[];
  tierUsed: AlgoTier;
  fallbackNotice?: string;
}> {
  const combinedCode =
    mode === 'separate' && targetClassId
      ? item.programsByClass[targetClassId] || ''
      : item.classes.map((c) => item.programsByClass[c.id] || '').join('\n\n');

  const classLabel =
    mode === 'separate' && targetClassId
      ? item.classes.find((c) => c.id === targetClassId)?.name || 'Class'
      : item.classes[0]?.name || 'Program';

  if (tier === 'high') {
    try {
      const data = await apiFetch<{ blocks?: ScratchBlock[]; algorithmText?: string }>(
        '/api/ai/generate-algo',
        {
          method: 'POST',
          body: JSON.stringify({
            language: item.language,
            className: classLabel,
            questionText: item.questionText,
            code: combinedCode,
          }),
        }
      );
      if (Array.isArray(data.blocks) && data.blocks.length > 0) {
        const text = data.algorithmText?.trim() || blocksToAlgorithmText(data.blocks);
        return {
          blocks: data.blocks,
          algorithmText: text,
          flowchartNodes: blocksToFlowchartNodes(data.blocks),
          tierUsed: 'high',
        };
      }
    } catch {
      // fall through cleanly to Moderate AST fallback
    }
    const fallbackBlocks = generateBlocksOffline(combinedCode, item.language, 'moderate', classLabel);
    return {
      blocks: fallbackBlocks,
      algorithmText: blocksToAlgorithmText(fallbackBlocks),
      flowchartNodes: blocksToFlowchartNodes(fallbackBlocks),
      tierUsed: 'moderate',
      fallbackNotice: 'AI High tier unavailable right now — generated cleanly using Moderate AST analyzer.',
    };
  }

  const blocks = generateBlocksOffline(combinedCode, item.language, tier, classLabel);
  return {
    blocks,
    algorithmText: blocksToAlgorithmText(blocks),
    flowchartNodes: blocksToFlowchartNodes(blocks),
    tierUsed: tier,
  };
}
