import { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Search, X } from 'lucide-react';
import { filterSuggestions, type WishlistSuggestion } from '../data/wishlistSuggestions';
import { sanitizeGameString } from '../utils/security';

const MAX_TAG_QUERY_CHARS = 120;

export function mergeUniqueTags(
  existing: string[],
  incoming: string[],
  maxItems = 25,
  maxTagLen = 80,
): string[] {
  const seen = new Set(existing.map((item) => item.trim().toLowerCase()));
  const result = [...existing];
  const boundedIncoming = incoming.slice(0, maxItems * 2);
  for (const raw of boundedIncoming) {
    const clean = sanitizeGameString(raw, maxTagLen);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= maxItems) break;
  }
  return result;
}

interface TagAutocompleteInputProps {
  id: string;
  label: string;
  placeholder?: string;
  values: string[];
  onChange: (next: string[]) => void;
  inputValue: string;
  onInputValueChange: (val: string) => void;
  suggestions: WishlistSuggestion[];
  warnings?: string[];
  maxItems?: number;
}

export function TagAutocompleteInput({
  id,
  label,
  placeholder,
  values,
  onChange,
  inputValue,
  onInputValueChange,
  suggestions,
  warnings,
  maxItems = 25,
}: TagAutocompleteInputProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const filtered = useMemo(
    () => filterSuggestions(suggestions, inputValue, values, 8),
    [suggestions, inputValue, values],
  );

  const trimmedQuery = inputValue.trim();
  const hasExactSuggestion = filtered.some(
    (s) => s.value.toLowerCase() === trimmedQuery.toLowerCase(),
  );
  const alreadySelected = values.some(
    (v) => v.toLowerCase() === trimmedQuery.toLowerCase(),
  );
  const showCustomAdd = trimmedQuery.length > 0 && !hasExactSuggestion && !alreadySelected;
  const showDropdown = open && (filtered.length > 0 || showCustomAdd);

  const commitValue = (raw: string) => {
    const next = mergeUniqueTags(values, [raw], maxItems);
    onChange(next);
    onInputValueChange('');
    setHighlightedIndex(-1);
  };

  const handleInputChange = (raw: string) => {
    const bounded = raw.slice(0, 2048);
    if (bounded.includes(',')) {
      const parts = bounded.split(',');
      const beforeLast = parts.slice(0, -1);
      const trailing = parts[parts.length - 1] ?? '';
      const next = mergeUniqueTags(values, beforeLast, maxItems);
      if (next.length !== values.length) {
        onChange(next);
      }
      onInputValueChange(trailing.replace(/^\s+/, '').slice(0, MAX_TAG_QUERY_CHARS));
    } else {
      onInputValueChange(bounded.slice(0, MAX_TAG_QUERY_CHARS));
    }
    setOpen(true);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (filtered.length === 0) return;
      e.preventDefault();
      setOpen(true);
      setHighlightedIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      if (filtered.length === 0) return;
      e.preventDefault();
      setOpen(true);
      setHighlightedIndex((prev) => (prev <= 0 ? filtered.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (open && highlightedIndex >= 0 && filtered[highlightedIndex]) {
        commitValue(filtered[highlightedIndex].value);
      } else if (trimmedQuery) {
        commitValue(trimmedQuery);
      }
      setOpen(true);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setHighlightedIndex(-1);
    } else if (e.key === 'Backspace' && inputValue === '' && values.length > 0) {
      onChange(values.slice(0, -1));
    }
  };

  const handleBlur = () => {
    if (trimmedQuery) {
      commitValue(trimmedQuery);
    }
    setOpen(false);
    setHighlightedIndex(-1);
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[11px] text-zinc-400">
        {label}
      </label>

      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
        <input
          id={id}
          type="text"
          role="combobox"
          maxLength={MAX_TAG_QUERY_CHARS}
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          value={inputValue}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 py-1.5 pl-8 pr-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
        />

        {showDropdown && (
          <div
            role="listbox"
            className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-lg border border-zinc-700 bg-zinc-950 p-1 shadow-2xl"
          >
            {filtered.map((s, idx) => (
              <button
                key={s.value}
                type="button"
                role="option"
                aria-selected={idx === highlightedIndex}
                onMouseDown={(e) => {
                  e.preventDefault();
                  commitValue(s.value);
                }}
                onMouseEnter={() => setHighlightedIndex(idx)}
                className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition ${
                  idx === highlightedIndex
                    ? 'bg-amber-500/20 text-amber-100'
                    : 'text-zinc-200 hover:bg-zinc-800'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  {s.affix && (
                    <span
                      className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold uppercase ${
                        s.affix === 'prefix'
                          ? 'bg-indigo-500/20 text-indigo-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {s.affix === 'prefix' ? 'P' : 'S'}
                    </span>
                  )}
                  <span className="truncate font-medium">{s.value}</span>
                </div>
                {s.hint && (
                  <span className="shrink-0 text-[10px] text-amber-300/85">{s.hint}</span>
                )}
              </button>
            ))}

            {showCustomAdd && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  commitValue(trimmedQuery);
                }}
                className={`flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs text-sky-300 hover:bg-zinc-800 ${
                  filtered.length > 0 ? 'mt-1 border-t border-zinc-800 pt-1.5' : ''
                }`}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Freitext hinzufügen: &bdquo;{trimmedQuery}&ldquo;</span>
              </button>
            )}
          </div>
        )}
      </div>

      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((val) => (
            <span
              key={val}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-100"
            >
              <span>{val}</span>
              <button
                type="button"
                aria-label={`Entfernen: ${val}`}
                onClick={() => onChange(values.filter((v) => v !== val))}
                className="rounded text-zinc-400 hover:text-red-300"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {warnings && warnings.length > 0 && (
        <div className="space-y-1">
          {warnings.map((w, idx) => (
            <div
              key={idx}
              className="flex items-start gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1.5 text-[11px] text-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
