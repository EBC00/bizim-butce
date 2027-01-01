'use client';
import { CalendarDays } from 'lucide-react';
import { useState } from 'react';
import { Chip } from '@/components/ui/chips';
import { Input } from '@/components/ui/field';
import { addDaysISO, formatDateTR, isValidISODate, parseTRDate } from '@/lib/dates';

/** Takvim simgesine dokununca telefonun/tarayıcının kendi tarih seçicisi açılır */
function CalendarButton({ iso, onPick }: { iso: string; onPick: (iso: string) => void }) {
  return (
    <span className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500">
      <CalendarDays className="size-5" aria-hidden />
      <input
        type="date"
        aria-label="Takvimden tarih seç"
        value={iso}
        min="1900-01-01"
        max="2200-12-31"
        onChange={(e) => {
          if (isValidISODate(e.target.value)) onPick(e.target.value);
        }}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker();
          } catch {
            // showPicker desteklenmiyorsa tarayıcı kendi seçicisini açar
          }
        }}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </span>
  );
}

/** GG.AA.YYYY metin kutusu + takvim + "Bugün / Dün" kısayolları */
export function DateField({
  id,
  text,
  today,
  onTextChange,
  invalid,
}: {
  id: string;
  text: string;
  today: string;
  onTextChange: (text: string) => void;
  invalid?: boolean;
}) {
  const iso = parseTRDate(text) ?? '';
  const yesterday = addDaysISO(today, -1);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-40 flex-1">
        <Input
          id={id}
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder="GG.AA.YYYY"
          autoComplete="off"
          aria-invalid={invalid || undefined}
          className="pr-12 tabular-nums"
        />
        <CalendarButton iso={iso} onPick={(value) => onTextChange(formatDateTR(value))} />
      </div>
      <div role="radiogroup" aria-label="Hızlı tarih" className="flex gap-2">
        <Chip active={iso === today} onClick={() => onTextChange(formatDateTR(today))}>
          Bugün
        </Chip>
        <Chip active={iso === yesterday} onClick={() => onTextChange(formatDateTR(yesterday))}>
          Dün
        </Chip>
      </div>
    </div>
  );
}

/** Filtrelerde kullanılan sade tarih kutusu: geçerli bir tarih girilince ya da silinince bildirir */
export function DateFilterInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (iso: string) => void;
}) {
  const [text, setText] = useState(value ? formatDateTR(value) : '');
  return (
    <div className="relative">
      <Input
        id={id}
        aria-label={label}
        value={text}
        placeholder="GG.AA.YYYY"
        autoComplete="off"
        className="pr-12 tabular-nums"
        onChange={(e) => {
          setText(e.target.value);
          const parsed = parseTRDate(e.target.value);
          if (parsed) onChange(parsed);
          else if (e.target.value.trim() === '') onChange('');
        }}
      />
      <CalendarButton
        iso={parseTRDate(text) ?? ''}
        onPick={(picked) => {
          setText(formatDateTR(picked));
          onChange(picked);
        }}
      />
    </div>
  );
}
