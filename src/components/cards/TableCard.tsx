import React from 'react';
import { Columns3, Plus, Rows3, Trash2 } from 'lucide-react';
import { createParagraphDoc, type Card, type TableContent } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { RichTextEditor } from '../editor/RichTextEditor';

export const TableCard: React.FC<{ card: Card<TableContent>; isEditing: boolean; inColumn?: boolean }> = ({
  card,
  isEditing,
  inColumn,
}) => {
  const updateCard = useBoardlyStore((s) => s.updateCard);
  const { columns, hasHeader, cells } = card.content;

  const setTable = (next: TableContent) => {
    updateCard<TableContent>(card.id, { content: next }, true);
  };

  const updateCell = (r: number, c: number, doc: TableContent['cells'][number][number]) => {
    const nextCells = cells.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? doc : cell)) : row));
    setTable({ ...card.content, cells: nextCells });
  };

  const addRow = () => {
    setTable({
      ...card.content,
      cells: [...cells, Array.from({ length: columns }, () => createParagraphDoc(''))],
    });
  };

  const removeRow = (rIdx: number) => {
    if (cells.length <= 1) return;
    setTable({ ...card.content, cells: cells.filter((_, i) => i !== rIdx) });
  };

  const addCol = () => {
    setTable({
      ...card.content,
      columns: columns + 1,
      cells: cells.map((row) => [...row, createParagraphDoc('')]),
    });
  };

  const removeCol = (cIdx: number) => {
    if (columns <= 1) return;
    setTable({
      ...card.content,
      columns: columns - 1,
      cells: cells.map((row) => row.filter((_, i) => i !== cIdx)),
    });
  };

  return (
    <div
      className={`flex h-full w-full flex-col rounded-[10px] bg-white p-4 ${
        inColumn ? 'border border-black/[0.06] shadow-control' : ''
      }`}
    >
      <div className="mb-3 flex flex-col items-center gap-2">
        <input
          type="text"
          value={card.title ?? ''}
          placeholder="Table"
          onChange={(e) => updateCard(card.id, { title: e.target.value }, true)}
          onPointerDown={(e) => {
            if (isEditing) e.stopPropagation();
          }}
          onKeyDown={(e) => e.stopPropagation()}
          readOnly={!isEditing}
          className="w-full bg-transparent text-center font-serif text-[18px] font-semibold tracking-[-0.02em] text-[#1b1b1d] placeholder:text-[#b4b4bc] focus:outline-none"
        />
        <div className={`flex items-center gap-1 ${isEditing ? '' : 'hidden'}`} onPointerDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            title="Toggle header row"
            onClick={() => setTable({ ...card.content, hasHeader: !hasHeader })}
            className={`rounded-sm px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
              hasHeader ? 'bg-[#141416] text-white' : 'bg-black/[0.05] text-[#5c5c64] hover:bg-black/[0.09]'
            }`}
          >
            Header
          </button>
          <button
            type="button"
            title="Add row"
            onClick={addRow}
            className="flex items-center gap-0.5 rounded bg-neutral-100 px-1.5 py-0.5 text-[10.5px] font-medium text-neutral-600 hover:bg-neutral-200"
          >
            <Rows3 size={11} /> +
          </button>
          <button
            type="button"
            title="Add column"
            onClick={addCol}
            className="flex items-center gap-0.5 rounded bg-neutral-100 px-1.5 py-0.5 text-[10.5px] font-medium text-neutral-600 hover:bg-neutral-200"
          >
            <Columns3 size={11} /> +
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-md border border-black/[0.09]">
        <table className="w-full border-collapse text-left">
          <tbody>
            {cells.map((row, rIdx) => {
              const isHeader = hasHeader && rIdx === 0;
              return (
                <tr key={rIdx} className="group">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`min-w-[85px] border-b border-r border-neutral-200 px-2 py-1.5 align-top last:border-r-0 ${
                        isHeader ? 'bg-[#ececef] font-semibold text-neutral-900' : 'bg-white'
                      }`}
                    >
                      <div className={!isEditing ? 'pointer-events-none' : ''}>
                        <RichTextEditor
                          content={cell}
                          onChange={(doc) => updateCell(rIdx, cIdx, doc)}
                          editable={isEditing}
                          compact
                          enableSlash={false}
                          placeholder={isHeader ? 'Heading' : '—'}
                        />
                      </div>
                      {isEditing && rIdx === 0 && columns > 1 && (
                        <button
                          type="button"
                          onClick={() => removeCol(cIdx)}
                          onPointerDown={(e) => e.stopPropagation()}
                          title="Delete column"
                          className="mt-1 hidden text-[10px] text-neutral-400 hover:text-red-500 group-hover:inline-block"
                        >
                          Remove col
                        </button>
                      )}
                    </td>
                  ))}
                  {isEditing && cells.length > 1 && (
                    <td className="w-6 border-b border-neutral-200 bg-neutral-50 text-center align-middle">
                      <button
                        type="button"
                        onClick={() => removeRow(rIdx)}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="p-1 text-neutral-300 hover:text-red-500"
                        title="Remove row"
                      >
                        <Trash2 size={11} />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {isEditing && (
        <button
          type="button"
          onClick={addRow}
          onPointerDown={(e) => e.stopPropagation()}
          className="mt-1.5 flex items-center gap-1 self-start rounded px-1.5 py-0.5 text-[11px] font-medium text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
        >
          <Plus size={12} /> Row
        </button>
      )}
    </div>
  );
};
