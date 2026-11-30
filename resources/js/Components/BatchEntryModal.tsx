import React, { useState } from 'react';

interface BatchRow {
  id: string;
  page_number: number;
  entry_number: number;
  first_name: string;
  middle_name: string;
  last_name: string;
  suffix: string;
  sex: 'male' | 'female';
  date_of_birth: string;
  place_of_birth: string;
  date_of_death?: string;
  father_name: string;
  mother_name: string;
  spouse_first_name?: string;
  spouse_last_name?: string;
  legitimacy: string;
  godparents: string;
  witnesses: string;
  register_notes: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  initialSacrament: string;
}

export default function BatchEntryModal({ open, onClose, initialSacrament }: Props) {
  const [rows, setRows] = useState<BatchRow[]>([createEmptyRow(1, 1)]);

  function createEmptyRow(entryNum: number, pageNum: number): BatchRow {
    return {
      id: Math.random().toString(36).substring(2, 9),
      page_number: pageNum,
      entry_number: entryNum,
      first_name: '',
      middle_name: '',
      last_name: '',
      suffix: '',
      sex: 'male',
      date_of_birth: '',
      place_of_birth: '',
      date_of_death: '',
      father_name: '',
      mother_name: '',
      spouse_first_name: '',
      spouse_last_name: '',
      legitimacy: 'legitimate',
      godparents: '',
      witnesses: '',
      register_notes: '',
    };
  }

  const addRow = () => {
    const last = rows[rows.length - 1];
    const nextEntry = last ? Number(last.entry_number) + 1 : rows.length + 1;
    const newRow = createEmptyRow(nextEntry, last?.page_number || 1);
    setRows([...rows, newRow]);
  };

  const updateRow = <Field extends keyof BatchRow>(
    index: number,
    field: Field,
    value: BatchRow[Field],
  ) => {
    const updated = [...rows];
    updated[index] = { ...updated[index], [field]: value };
    setRows(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // submit via Inertia post to /records/batch (backend already exists)
    // The component does not manage posting directly; BookView will forward the rows.
    onClose();
  };

  return (
    !open ? null : (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
        <form
          onSubmit={handleSubmit}
          className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">
              Batch Entry – {initialSacrament.charAt(0).toUpperCase() + initialSacrament.slice(1)}
            </h2>
            <button type="button" onClick={onClose} aria-label="Close batch entry">
              ×
            </button>
          </div>
          {rows.map((row, idx) => (
            <div key={row.id} className="grid grid-cols-2 gap-4 border-b py-2">
              <label className="text-sm font-medium">
                First Name
                <input
                  className="mt-1 w-full rounded border p-2"
                  value={row.first_name}
                  onChange={(event) => updateRow(idx, 'first_name', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium">
                Last Name
                <input
                  className="mt-1 w-full rounded border p-2"
                  value={row.last_name}
                  onChange={(event) => updateRow(idx, 'last_name', event.target.value)}
                />
              </label>
            </div>
          ))}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={addRow} className="rounded border px-3 py-2 text-sm">
              Add Row
            </button>
            <button type="submit" className="rounded bg-emerald-600 px-3 py-2 text-sm font-bold text-white">
              Submit Batch
            </button>
            <button type="button" onClick={onClose} className="rounded border px-3 py-2 text-sm">
              Cancel
            </button>
          </div>
        </form>
      </div>
    )
  );
}
