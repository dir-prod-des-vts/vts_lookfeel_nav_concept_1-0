// Synced from reimagined @ 6cb94c6e (design-system/src/blocks/filter-menu.tsx). Edit only to fix imports. Modified: the Filters button shows no applied count on desktop (only the mobile button does; filter pills still do); added Sort (sort prop) and view management (activeViewId, onRenameView, onDeleteView, onSetDefaultView).
import {
  defineMessages,
  useMessages,
  type MessageLookup,
} from "@/components/foundations/vts-provider";
import { fitRow } from "@/lib/fit-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Calendar } from "@/components/ui/calendar";
import { Command, CommandItem, CommandList } from "@/components/ui/command";
import { CreateViewDialog } from "@/components/ui/create-view-dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { BackArrow, FullScreenDialog } from "@/components/ui/full-screen-dialog";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Item } from "@/components/ui/item";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RangeFilter } from "@/components/ui/range-filter";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Calendar as CalendarIcon,
  Check,
  ChevronDown,
  ChevronRight,
  ListFilter,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";

const MESSAGES = defineMessages("filter_menu", {
  filters: "Filters",
  saved_views: "Saved views",
  view: "View:",
  manage_views: "Manage views",
  manage_views_description: "Rename, delete or choose the view that opens by default.",
  set_default: "Set as default",
  rename: "Rename",
  delete_view: "Delete",
  sort: "Sort",
  sort_by: "Sort by",
  order: "Order",
  ascending: "Ascending",
  descending: "Descending",
  clear_sort: "Clear sort",
  create_view: "Create view",
  clear: "Clear",
  clear_all: "Clear all",
  clear_field: "Clear {{ field }}",
  remove_filter: "Remove {{ field }} filter",
  more: "+ {{ count }} more",
  keyword_placeholder: "Type to search...",
  close_filters: "Close filters",
  close_saved_views: "Close saved views",
  back_to_filters: "Back to filters",
  loading: "Loading filters",
  customize_menu: "Pin filters",
  customize_filters: "Customize filters",
  pin_filter: "Pin {{ field }}",
  unpin_filter: "Unpin {{ field }}",
  select_all: "Select all",
  no_options: "No options",
  range: "{{ min }} - {{ max }}",
  date_range: "{{ from }} – {{ to }}",
  pick_date: "Pick a date",
  show_results_for: "Show results for",
  date_preset: "Select date range preset",
  from: "From",
  to: "To",
  from_date: "From date",
  to_date: "To date",
  preset_custom: "Custom",
  preset_this_week: "This week",
  preset_this_month: "This month",
  preset_this_year: "This year",
  preset_last_week: "Last week",
  preset_last_month: "Last month",
  preset_last_year: "Last year",
  preset_last_30_days: "Last 30 days",
  preset_last_90_days: "Last 90 days",
  preset_last_6_months: "Last 6 months",
  preset_all_time: "All time",
});

type Messages = MessageLookup<typeof MESSAGES.messages>;

/** Mobile nav-list row item — hover inset matches desktop CommandItem (mx-1 ≈ Command's p-1). */
const ROW_GAP = 8;

const MOBILE_ROW_ITEM = "hover:bg-accent cursor-pointer gap-2 rounded-md px-2 py-1.5 text-start";
const MOBILE_OPTION_ITEM = "cursor-pointer gap-2 rounded-md px-2 py-1.5 text-start";

const COUNT_BADGE = "size-4 justify-center rounded-full p-0 text-xs leading-none";

const numberFormat = new Intl.NumberFormat();

interface FilterMenuFieldBase {
  id: string;
  label: string;
  /** Keep its pill in the desktop row even with no value. Keyword fields are always pinned. */
  pinned?: boolean;
  /** Icon shown in the flyout variant; replaced by a check when the field has an applied value. */
  icon?: React.ElementType<{ className?: string }>;
}

export interface FilterMenuOption {
  id: string;
  label: string;
}

export interface FilterMenuOptionsField extends FilterMenuFieldBase {
  type: "options";
  options: FilterMenuOption[];
}

export interface FilterMenuRangeField extends FilterMenuFieldBase {
  type: "range";
  min: number;
  max: number;
  step?: number;
  /** Relative bucket counts across [min, max], drawn above the slider. */
  histogram?: number[];
  /** Defaults to `Intl.NumberFormat`. */
  formatValue?: (value: number) => string;
  /** Fixed prefix on the min/max inputs, e.g. "$". */
  unit?: string;
}

export interface FilterMenuKeywordField extends FilterMenuFieldBase {
  type: "keyword";
  placeholder?: string;
}

export interface FilterMenuDateRangeField extends FilterMenuFieldBase {
  type: "date-range";
}

export type FilterMenuField =
  | FilterMenuOptionsField
  | FilterMenuRangeField
  | FilterMenuKeywordField
  | FilterMenuDateRangeField;

type PillField = FilterMenuOptionsField | FilterMenuRangeField | FilterMenuDateRangeField;

export interface FilterMenuSavedView {
  id: string;
  label: string;
  /** Built-in views can be renamed only by a copy, so they get no rename or delete. */
  builtIn?: boolean;
  isDefault?: boolean;
}

export interface FilterMenuSortField {
  id: string;
  label: string;
}

export interface FilterMenuSortValue {
  id: string;
  dir: "asc" | "desc";
}

export interface FilterMenuSort {
  fields: FilterMenuSortField[];
  value: FilterMenuSortValue | null;
  /** The sort when none is chosen. It still shows on the button, but isn't styled as applied and has no clear button. */
  defaultValue?: FilterMenuSortValue;
  onChange: (value: FilterMenuSortValue | null) => void;
}

export interface FilterMenuData {
  groups: Array<{ label: string; fields: FilterMenuField[] }>;
  savedViews: FilterMenuSavedView[];
}

export interface FilterMenuRange {
  min: number;
  max: number;
}

export interface FilterMenuDateRange {
  preset: string;
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
}

/** Option ids, a narrowed range, a narrowed date range, or keyword text. */
export type FilterMenuFieldValue = string[] | FilterMenuRange | FilterMenuDateRange | string;

/** Keyed by field id. Unfiltered fields are absent. */
export type FilterMenuValue = Partial<Record<string, FilterMenuFieldValue>>;

export interface FilterMenuProps {
  data: FilterMenuData;
  value: FilterMenuValue;
  onValueChange: (value: FilterMenuValue) => void;
  /** "Clear all" calls this instead of `onValueChange({})`, for filters that must survive it. */
  onClearAll?: () => void;
  /** Omit, with `onCreateView`, to hide Saved views. */
  onSelectView?: (id: string) => void;
  /** Omit to hide "Create view". Receives the view name and the filter labels to save. */
  onCreateView?: (name: string, filters: string[]) => void;
  /** The view that is applied now. Its name shows on the Saved views button. */
  activeViewId?: string;
  /** With these, a "Manage views" row opens a dialog to rename, delete and set the default view. */
  onRenameView?: (id: string, name: string) => void;
  onDeleteView?: (id: string) => void;
  onSetDefaultView?: (id: string) => void;
  /** Adds a Sort menu next to Saved views. */
  sort?: FilterMenuSort;
  /** Override which field IDs show as default pills. When omitted, `field.pinned` controls it. */
  pinnedFields?: string[];
  /** When provided, a customize icon appears in the desktop row to toggle pinned fields. */
  onPinnedFieldsChange?: (fieldIds: string[]) => void;
}

interface FieldHandlers {
  onToggleOption: (fieldId: string, optionId: string) => void;
  onSelectAllOptions: (fieldId: string, allOptionIds: string[]) => void;
  onRangeChange: (field: FilterMenuRangeField, range: [number, number]) => void;
  onKeywordChange: (fieldId: string, keyword: string) => void;
  onDateRangeChange: (fieldId: string, range: FilterMenuDateRange | undefined) => void;
  onClearField: (fieldId: string) => void;
}

function selectedOptions(value: FilterMenuValue, fieldId: string): string[] {
  const stored = value[fieldId];
  return Array.isArray(stored) ? stored : [];
}

function NoOptions() {
  const m = useMessages(MESSAGES);
  return <p className="text-muted-foreground px-2 py-1.5 text-sm">{m("no_options")}</p>;
}

function keywordText(value: FilterMenuValue, fieldId: string): string {
  const stored = value[fieldId];
  return typeof stored === "string" ? stored : "";
}

/** The stored range if narrowed, else the field's full bounds. */
function rangeBounds(field: FilterMenuRangeField, value: FilterMenuValue): [number, number] {
  const stored = value[field.id];
  if (stored && typeof stored === "object" && !Array.isArray(stored) && "min" in stored) {
    return [(stored as FilterMenuRange).min, (stored as FilterMenuRange).max];
  }
  return [field.min, field.max];
}

function formatBound(field: FilterMenuRangeField, bound: number): string {
  return field.formatValue ? field.formatValue(bound) : numberFormat.format(bound);
}

function formatDateForLabel(date?: string): string {
  return date
    ? new Date(date + "T00:00:00").toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
    : "?";
}

/** What a field shows as applied; empty when it isn't filtering. */
function appliedLabels(field: FilterMenuField, value: FilterMenuValue, m: Messages): string[] {
  if (field.type === "keyword") {
    const text = keywordText(value, field.id).trim();
    return text ? [text] : [];
  }
  if (field.type === "range") {
    const [lo, hi] = rangeBounds(field, value);
    if (lo === field.min && hi === field.max) return [];
    return [m("range", { min: formatBound(field, lo), max: formatBound(field, hi) })];
  }
  if (field.type === "date-range") {
    const stored = value[field.id];
    if (!stored || typeof stored !== "object" || Array.isArray(stored) || !("preset" in stored))
      return [];
    const range = stored as FilterMenuDateRange;
    if (range.preset === "all-time") return [m("preset_all_time")];
    if (range.preset !== "custom") {
      const presetKey = DATE_PRESETS.find((p) => p.id === range.preset)?.key;
      return presetKey ? [m(presetKey)] : [];
    }
    if (range.from || range.to) {
      return [
        m("date_range", { from: formatDateForLabel(range.from), to: formatDateForLabel(range.to) }),
      ];
    }
    return [];
  }
  const selected = selectedOptions(value, field.id);
  return field.options.filter((option) => selected.includes(option.id)).map((o) => o.label);
}

function isApplied(field: FilterMenuField, value: FilterMenuValue) {
  // Only the count matters here, so the copy stays untranslated.
  return appliedLabels(field, value, (key) => key).length > 0;
}

function FieldRangeFilter({
  field,
  value,
  onRangeChange,
}: {
  field: FilterMenuRangeField;
  value: FilterMenuValue;
  onRangeChange: FieldHandlers["onRangeChange"];
}) {
  return (
    <RangeFilter
      min={field.min}
      max={field.max}
      step={field.step}
      histogram={field.histogram}
      unit={field.unit}
      value={rangeBounds(field, value)}
      onValueCommit={(range) => onRangeChange(field, range)}
    />
  );
}

/** A checkbox look without a nested control, for rows that are already buttons. */
function CheckIndicator({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "border-input flex size-4 shrink-0 items-center justify-center rounded-[4px] border",
        checked && "border-primary bg-primary text-primary-foreground",
      )}
    >
      {checked && <Check className="text-primary-foreground size-3.5" />}
    </span>
  );
}

function KeywordFieldContent({
  field,
  value,
  onKeywordChange,
  className,
}: {
  field: FilterMenuKeywordField;
  value: FilterMenuValue;
  onKeywordChange: FieldHandlers["onKeywordChange"];
  className?: string;
}) {
  const m = useMessages(MESSAGES);
  return (
    <div className={cn("w-full p-3", className)}>
      <InputGroup className="bg-card">
        <InputGroupAddon>
          <Search className="size-4" />
        </InputGroupAddon>
        <InputGroupInput
          aria-label={field.label}
          value={keywordText(value, field.id)}
          onChange={(event) => onKeywordChange(field.id, event.target.value)}
          placeholder={field.placeholder ?? m("keyword_placeholder")}
          className="text-sm"
        />
      </InputGroup>
    </div>
  );
}

function parseDateString(iso: string): Date | undefined {
  if (!iso) return undefined;
  const parts = iso.split("-").map(Number);
  const [year, month, day] = parts as [number, number, number];
  return new Date(year, month - 1, day);
}

function formatDateString(iso: string): string {
  const d = parseDateString(iso);
  if (!d) return "";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function toIsoString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function DatePickerButton({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (iso: string) => void;
  label: string;
}) {
  const m = useMessages(MESSAGES);
  const [open, setOpen] = useState(false);
  const selected = parseDateString(value);

  function handleSelect(date: Date | undefined) {
    onChange(date ? toIsoString(date) : "");
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen} modal={false}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            aria-label={label}
            className="w-full min-w-0 justify-between font-normal"
          />
        }
      >
        <span className={cn(!value && "text-muted-foreground")}>
          {value ? formatDateString(value) : m("pick_date")}
        </span>
        <CalendarIcon className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <Calendar mode="single" selected={selected} onSelect={handleSelect} />
      </PopoverContent>
    </Popover>
  );
}

function DateRangeFilter({
  field,
  value,
  onDateRangeChange,
}: {
  field: FilterMenuDateRangeField;
  value: FilterMenuValue;
  onDateRangeChange: (fieldId: string, range: FilterMenuDateRange | undefined) => void;
}) {
  const m = useMessages(MESSAGES);
  const stored = value[field.id];
  const dateRange =
    stored && typeof stored === "object" && !Array.isArray(stored) && "preset" in stored
      ? (stored as FilterMenuDateRange)
      : null;

  const preset = dateRange?.preset ?? "custom";
  const from = dateRange?.from ?? "";
  const to = dateRange?.to ?? "";

  function handlePresetChange(newPreset: string) {
    if (newPreset === "all-time") {
      onDateRangeChange(field.id, { preset: "all-time" });
    } else if (newPreset === "custom") {
      onDateRangeChange(field.id, from || to ? { preset: "custom", from, to } : undefined);
    } else {
      const dates = getPresetDates(newPreset);
      onDateRangeChange(field.id, dates ? { preset: newPreset, ...dates } : { preset: newPreset });
    }
  }

  function handleFromChange(newFrom: string) {
    onDateRangeChange(
      field.id,
      newFrom || to ? { preset: "custom", from: newFrom, to } : undefined,
    );
  }

  function handleToChange(newTo: string) {
    onDateRangeChange(field.id, from || newTo ? { preset: "custom", from, to: newTo } : undefined);
  }

  return (
    <div className="flex flex-col gap-3 p-3">
      <div className="flex flex-col gap-1.5">
        <span className="text-muted-foreground text-xs">{m("show_results_for")}</span>
        <Select
          value={preset}
          items={DATE_PRESETS.map((p) => ({ value: p.id, label: m(p.key) }))}
          onValueChange={(v) => v && handlePresetChange(v)}
        >
          <SelectTrigger aria-label={m("date_preset")} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {DATE_PRESETS.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {m(p.key)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {preset !== "all-time" && (
        <div className="flex items-end gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="text-muted-foreground text-xs">{m("from")}</span>
            <DatePickerButton value={from} onChange={handleFromChange} label={m("from_date")} />
          </div>
          <span className="text-muted-foreground mb-2 shrink-0 text-sm">-</span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="text-muted-foreground text-xs">{m("to")}</span>
            <DatePickerButton value={to} onChange={handleToChange} label={m("to_date")} />
          </div>
        </div>
      )}
    </div>
  );
}

/** A pill's dropdown body. */
function OptionMenuItems({
  field,
  value,
  handlers,
}: {
  field: FilterMenuOptionsField;
  value: FilterMenuValue;
  handlers: FieldHandlers;
}) {
  const m = useMessages(MESSAGES);
  const selected = selectedOptions(value, field.id);
  const allOptionIds = field.options.map((o) => o.id);
  const allSelected = allOptionIds.length > 0 && allOptionIds.every((id) => selected.includes(id));
  return (
    <>
      <div className="flex justify-end gap-2 py-1 ps-1.5 pe-2">
        {allOptionIds.length > 0 && !allSelected && (
          <Button
            type="button"
            variant="link"
            size="xs"
            onClick={() => handlers.onSelectAllOptions(field.id, allOptionIds)}
            className="h-auto p-0 text-xs font-medium"
          >
            {m("select_all")}
          </Button>
        )}
        {selected.length > 0 && (
          <Button
            type="button"
            variant="link"
            size="xs"
            onClick={() => handlers.onClearField(field.id)}
            className="h-auto p-0 text-xs font-medium"
          >
            {m("clear")}
          </Button>
        )}
      </div>
      {field.options.length === 0 ? <NoOptions /> : null}
      {field.options.map((option) => {
        const checked = selected.includes(option.id);
        return (
          <DropdownMenuCheckboxItem
            key={option.id}
            checked={checked}
            onCheckedChange={() => handlers.onToggleOption(field.id, option.id)}
            className="py-1.5 [&_[data-slot=dropdown-menu-checkbox-item-indicator]]:hidden"
          >
            <CheckIndicator checked={checked} />
            {option.label}
          </DropdownMenuCheckboxItem>
        );
      })}
    </>
  );
}

/**
 * One component whether or not the field has a value, so gaining the first
 * value updates it in place instead of remounting and closing its dropdown.
 */
function FieldChip({
  field,
  value,
  handlers,
  onOpenChange,
}: {
  field: PillField;
  value: FilterMenuValue;
  handlers: FieldHandlers;
  onOpenChange: (fieldId: string, open: boolean) => void;
}) {
  const m = useMessages(MESSAGES);
  const applied = appliedLabels(field, value, m);
  const isActive = applied.length > 0;
  const label = applied.length === 1 ? applied[0] : field.label;
  // No end border once the X joins, so the chip reads as one control.
  const trigger = (
    <Button type="button" variant="outline" size="chip" className={cn(isActive && "border-e-0")} />
  );
  const triggerContent = (
    <>
      {label}
      {applied.length > 1 && <Badge className={COUNT_BADGE}>{applied.length}</Badge>}
      {!isActive && <ChevronDown data-icon="inline-end" className="size-4" />}
    </>
  );

  return (
    <ButtonGroup className={cn("shrink-0 rounded-lg", isActive && "bg-primary/10")}>
      {field.type === "range" || field.type === "date-range" ? (
        // A popover, not a menu: menu typeahead swallows typing in inputs.
        <Popover onOpenChange={(open) => onOpenChange(field.id, open)}>
          <PopoverTrigger render={trigger}>{triggerContent}</PopoverTrigger>
          <PopoverContent
            align="start"
            className={field.type === "date-range" ? "w-96 p-0" : "w-64 p-1"}
          >
            {field.type === "range" ? (
              <FieldRangeFilter
                field={field}
                value={value}
                onRangeChange={handlers.onRangeChange}
              />
            ) : (
              <DateRangeFilter
                field={field}
                value={value}
                onDateRangeChange={handlers.onDateRangeChange}
              />
            )}
          </PopoverContent>
        </Popover>
      ) : (
        // Non-modal like the popovers, so a click on the next control opens it.
        <DropdownMenu modal={false} onOpenChange={(open) => onOpenChange(field.id, open)}>
          <DropdownMenuTrigger render={trigger}>{triggerContent}</DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <OptionMenuItems field={field} value={value} handlers={handlers} />
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {isActive && (
        <Button
          type="button"
          variant="outline"
          size="icon-chip"
          aria-label={m("remove_filter", { field: field.label })}
          onClick={() => handlers.onClearField(field.id)}
        >
          <X />
        </Button>
      )}
    </ButtonGroup>
  );
}

/** Typed into directly, so no dropdown. */
function KeywordInput({
  field,
  value,
  onKeywordChange,
}: {
  field: FilterMenuKeywordField;
  value: FilterMenuValue;
  onKeywordChange: FieldHandlers["onKeywordChange"];
}) {
  const m = useMessages(MESSAGES);
  const text = keywordText(value, field.id);
  return (
    <InputGroup className="w-40 shrink-0">
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput
        aria-label={field.label}
        value={text}
        onChange={(event) => onKeywordChange(field.id, event.target.value)}
        placeholder={field.placeholder ?? field.label}
        className=""
      />
      {text && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label={m("clear_field", { field: field.label })}
            onClick={() => onKeywordChange(field.id, "")}
          >
            <X />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

const DATE_PRESETS = [
  { id: "custom", key: "preset_custom" },
  { id: "this-week", key: "preset_this_week" },
  { id: "this-month", key: "preset_this_month" },
  { id: "this-year", key: "preset_this_year" },
  { id: "last-week", key: "preset_last_week" },
  { id: "last-month", key: "preset_last_month" },
  { id: "last-year", key: "preset_last_year" },
  { id: "last-30-days", key: "preset_last_30_days" },
  { id: "last-90-days", key: "preset_last_90_days" },
  { id: "last-6-months", key: "preset_last_6_months" },
  { id: "all-time", key: "preset_all_time" },
] as const;

function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getPresetDates(preset: string): { from: string; to: string } | null {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  switch (preset) {
    case "this-week": {
      const start = new Date(today);
      start.setDate(today.getDate() - today.getDay());
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return { from: toLocalDateString(start), to: toLocalDateString(end) };
    }
    case "this-month": {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      return { from: toLocalDateString(start), to: toLocalDateString(end) };
    }
    case "this-year":
      return { from: `${today.getFullYear()}-01-01`, to: `${today.getFullYear()}-12-31` };
    case "last-week": {
      const start = new Date(today);
      start.setDate(today.getDate() - today.getDay() - 7);
      const end = new Date(today);
      end.setDate(today.getDate() - today.getDay() - 1);
      return { from: toLocalDateString(start), to: toLocalDateString(end) };
    }
    case "last-month": {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      return { from: toLocalDateString(start), to: toLocalDateString(end) };
    }
    case "last-year": {
      const y = today.getFullYear() - 1;
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    }
    case "last-30-days": {
      const start = new Date(today);
      start.setDate(today.getDate() - 30);
      return { from: toLocalDateString(start), to: toLocalDateString(today) };
    }
    case "last-90-days": {
      const start = new Date(today);
      start.setDate(today.getDate() - 90);
      return { from: toLocalDateString(start), to: toLocalDateString(today) };
    }
    case "last-6-months": {
      const start = new Date(today);
      start.setMonth(today.getMonth() - 6);
      return { from: toLocalDateString(start), to: toLocalDateString(today) };
    }
    default:
      return null;
  }
}

interface MegaMenuProps {
  groups: Array<{ label: string; fields: PillField[] }>;
  activeFieldId: string;
  onActiveFieldChange: (id: string) => void;
  value: FilterMenuValue;
  handlers: FieldHandlers;
  pinnedFields?: string[];
  onPinnedFieldsChange?: (fieldIds: string[]) => void;
}

// cmdk always marks one item data-selected, so its highlight is cancelled
// and hover plus the active field drive the background instead.
const MEGA_MENU_ITEM =
  "data-selected:bg-transparent data-selected:text-foreground hover:bg-primary/10 hover:text-foreground";
/** Pills pinned by default (`field.pinned`) when the app doesn't control `pinnedFields`. */
const DEFAULT_MAX_PINNED = 4;

const MEGA_MENU_SCROLL = "min-h-0 flex-1 overflow-y-auto";

/** Field list plus the active field's values. Shared by Filters and "+N more". */
function FilterMegaMenuContent({
  groups,
  activeFieldId,
  onActiveFieldChange,
  value,
  handlers,
  pinnedFields,
  onPinnedFieldsChange,
}: MegaMenuProps) {
  const m = useMessages(MESSAGES);
  const allFields = groups.flatMap((g) => g.fields);
  const active = allFields.find((field) => field.id === activeFieldId) ?? allFields[0];
  if (!active) return null;

  return (
    <PopoverContent
      align="start"
      // Never fall back to the side: a long option list would move the menu off its trigger.
      collisionAvoidance={{ side: "flip", fallbackAxisSide: "none" }}
      // Capped like DropdownMenu; each pane scrolls on its own.
      className="flex max-h-(--available-height) w-auto flex-row items-stretch gap-0 overflow-hidden rounded-xl p-0"
    >
      {/* h-auto beats Command's size-full, which would defeat the stretch. */}
      <Command className="bg-background h-auto w-46 self-stretch rounded-none!" loop>
        {/* Scroll here, not on CommandList, so the scrollbar shows (CommandList hides it). */}
        <div className={MEGA_MENU_SCROLL}>
          <CommandList className="max-h-none py-4">
            {groups.map((group, i) => (
              <div key={group.label}>
                <div
                  className={cn(
                    "text-muted-foreground px-2 pb-1 text-xs font-medium",
                    i > 0 && "pt-4",
                  )}
                >
                  {group.label || m("filters")}
                </div>
                {group.fields.map((field) => {
                  const isActive = field.id === active.id;
                  const isPinned = pinnedFields?.includes(field.id) ?? false;
                  return (
                    <CommandItem
                      key={field.id}
                      value={field.label}
                      onSelect={() => onActiveFieldChange(field.id)}
                      className={cn(
                        MEGA_MENU_ITEM,
                        isActive && "bg-primary/10! text-foreground!",
                        // Hide CommandItem's built-in trailing check; the chevron goes there.
                        "[&>svg:last-child]:hidden",
                      )}
                    >
                      {onPinnedFieldsChange && (
                        <button
                          type="button"
                          aria-label={
                            isPinned
                              ? m("unpin_filter", { field: field.label })
                              : m("pin_filter", { field: field.label })
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = isPinned
                              ? (pinnedFields ?? []).filter((id) => id !== field.id)
                              : [...(pinnedFields ?? []), field.id];
                            onPinnedFieldsChange(next);
                          }}
                          className="text-muted-foreground hover:text-foreground shrink-0"
                        >
                          <Pin className={cn("size-3", isPinned && "fill-primary text-primary")} />
                        </button>
                      )}
                      <span className="flex-1 truncate">{field.label}</span>
                      {isActive && <ChevronRight className="ms-auto size-4 rtl:rotate-180" />}
                    </CommandItem>
                  );
                })}
              </div>
            ))}
          </CommandList>
        </div>
      </Command>

      <Separator orientation="vertical" />

      {active.type === "range" ? (
        <div className="w-72 self-stretch overflow-y-auto py-4">
          <FieldRangeFilter field={active} value={value} onRangeChange={handlers.onRangeChange} />
        </div>
      ) : active.type === "date-range" ? (
        <div className="w-96 self-stretch overflow-y-auto">
          <DateRangeFilter
            field={active}
            value={value}
            onDateRangeChange={handlers.onDateRangeChange}
          />
        </div>
      ) : (
        <Command className="h-auto w-46 self-stretch rounded-none!" loop>
          {(() => {
            const selected = selectedOptions(value, active.id);
            const allOptionIds = active.options.map((o) => o.id);
            const allSelected =
              allOptionIds.length > 0 && allOptionIds.every((id) => selected.includes(id));
            return (
              <>
                <div className="flex justify-end gap-2 px-2 pt-3 pb-1">
                  {allOptionIds.length > 0 && !allSelected && (
                    <Button
                      type="button"
                      variant="link"
                      size="xs"
                      onClick={() => handlers.onSelectAllOptions(active.id, allOptionIds)}
                      className="h-auto p-0 text-xs font-medium"
                    >
                      {m("select_all")}
                    </Button>
                  )}
                  {selected.length > 0 && (
                    <Button
                      type="button"
                      variant="link"
                      size="xs"
                      onClick={() => handlers.onClearField(active.id)}
                      className="h-auto p-0 text-xs font-medium"
                    >
                      {m("clear")}
                    </Button>
                  )}
                </div>
                <div className={MEGA_MENU_SCROLL}>
                  <CommandList className="max-h-none pb-4">
                    {active.options.length === 0 ? <NoOptions /> : null}
                    {active.options.map((option) => {
                      const checked = selected.includes(option.id);
                      return (
                        <CommandItem
                          key={option.id}
                          value={option.label}
                          aria-checked={checked}
                          onSelect={() => handlers.onToggleOption(active.id, option.id)}
                          className="data-selected:text-foreground data-selected:bg-transparent"
                        >
                          <CheckIndicator checked={checked} />
                          <span className="truncate">{option.label}</span>
                        </CommandItem>
                      );
                    })}
                  </CommandList>
                </div>
              </>
            );
          })()}
        </Command>
      )}
    </PopoverContent>
  );
}

function OverflowTrigger({ count, ...megaMenuProps }: MegaMenuProps & { count: number }) {
  const m = useMessages(MESSAGES);
  return (
    <Popover>
      <PopoverTrigger
        render={<Button type="button" variant="ghost" className="shrink-0 font-semibold" />}
      >
        {m("more", { count })}
      </PopoverTrigger>
      <FilterMegaMenuContent {...megaMenuProps} />
    </Popover>
  );
}

function MobileFieldList({
  groups,
  value,
  handlers,
  onFieldSelect,
}: {
  groups: Array<{ label: string; fields: FilterMenuField[] }>;
  value: FilterMenuValue;
  handlers: FieldHandlers;
  onFieldSelect: (fieldId: string) => void;
}) {
  const m = useMessages(MESSAGES);
  const keywordFields = groups
    .flatMap((g) => g.fields)
    .filter((f): f is FilterMenuKeywordField => f.type === "keyword");

  const nonKeywordGroups = groups
    .map((g) => ({ ...g, fields: g.fields.filter((f) => f.type !== "keyword") }))
    .filter((g) => g.fields.length > 0);

  return (
    <div className="flex flex-col gap-2">
      {keywordFields.map((field) => (
        <KeywordFieldContent
          key={field.id}
          field={field}
          value={value}
          onKeywordChange={handlers.onKeywordChange}
          className="p-0"
        />
      ))}
      {nonKeywordGroups.map((group) => (
        <div key={group.label}>
          <div className="text-muted-foreground px-2 py-2.5 text-sm">
            {group.label || m("filters")}
          </div>
          {group.fields.map((field) => (
            <Item
              key={field.id}
              // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- `field.label` is this button's content; Item projects its children onto the render target at runtime, which the static check can't see.
              render={<button type="button" />}
              onClick={() => onFieldSelect(field.id)}
              className={MOBILE_ROW_ITEM}
            >
              <span className="flex-1 truncate">{field.label}</span>
              <ChevronRight className="size-4 shrink-0 rtl:rotate-180" />
            </Item>
          ))}
        </div>
      ))}
    </div>
  );
}

function MobileFieldValues({
  field,
  value,
  handlers,
}: {
  field: FilterMenuField;
  value: FilterMenuValue;
  handlers: FieldHandlers;
}) {
  const m = useMessages(MESSAGES);
  if (field.type === "keyword") {
    return (
      <KeywordFieldContent field={field} value={value} onKeywordChange={handlers.onKeywordChange} />
    );
  }
  if (field.type === "range") {
    return <FieldRangeFilter field={field} value={value} onRangeChange={handlers.onRangeChange} />;
  }
  if (field.type === "date-range") {
    return (
      <DateRangeFilter field={field} value={value} onDateRangeChange={handlers.onDateRangeChange} />
    );
  }

  const selected = selectedOptions(value, field.id);
  const allOptionIds = field.options.map((o) => o.id);
  const allSelected = allOptionIds.length > 0 && allOptionIds.every((id) => selected.includes(id));
  return (
    <div className="px-1 pb-1">
      <div className="flex justify-end gap-2 ps-1.5 pe-2 pb-1">
        {allOptionIds.length > 0 && !allSelected && (
          <Button
            type="button"
            variant="link"
            size="xs"
            onClick={() => handlers.onSelectAllOptions(field.id, allOptionIds)}
            className="h-auto p-0 text-xs font-medium"
          >
            {m("select_all")}
          </Button>
        )}
        {selected.length > 0 && (
          <Button
            type="button"
            variant="link"
            size="xs"
            onClick={() => handlers.onClearField(field.id)}
            className="h-auto p-0 text-xs font-medium"
          >
            {m("clear")}
          </Button>
        )}
      </div>
      {field.options.length === 0 ? <NoOptions /> : null}
      {field.options.map((option) => {
        const checked = selected.includes(option.id);
        return (
          <Item
            key={option.id}
            // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- `option.label` is this button's content; Item projects its children onto the render target at runtime, which the static check can't see.
            render={<button type="button" aria-pressed={checked} />}
            onClick={() => handlers.onToggleOption(field.id, option.id)}
            className={MOBILE_OPTION_ITEM}
          >
            <CheckIndicator checked={checked} />
            <span className="truncate">{option.label}</span>
          </Item>
        );
      })}
    </div>
  );
}

function SavedViewRows({
  savedViews,
  activeViewId,
  onSelectView,
  onCreateView,
  onManageViews,
}: {
  savedViews: FilterMenuSavedView[];
  activeViewId?: string;
  onSelectView?: (id: string) => void;
  onCreateView?: () => void;
  onManageViews?: () => void;
}) {
  const m = useMessages(MESSAGES);
  return (
    <div className="pb-1">
      {onSelectView &&
        savedViews.map((view) => (
          <Item
            key={view.id}
            // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- `view.label` is this button's content; Item projects its children onto the render target at runtime, which the static check can't see.
            render={<button type="button" />}
            onClick={() => onSelectView(view.id)}
            className="hover:bg-accent cursor-pointer gap-2 rounded-md px-0 py-1.5 text-start"
          >
            {view.label}
            {view.id === activeViewId && <Check className="text-muted-foreground ms-auto size-4" />}
          </Item>
        ))}
      {onManageViews && (
        <Item
          // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- `manage_views` is this button's content; Item projects its children onto the render target at runtime, which the static check can't see.
          render={<button type="button" />}
          onClick={onManageViews}
          className="hover:bg-accent cursor-pointer gap-2 rounded-md py-1.5 text-start"
        >
          <Pencil className="text-muted-foreground size-4" />
          {m("manage_views")}
        </Item>
      )}
      {onCreateView && (
        <Item
          // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- `create_view` is this button's content; Item projects its children onto the render target at runtime, which the static check can't see.
          render={<button type="button" />}
          onClick={onCreateView}
          className="hover:bg-accent cursor-pointer gap-2 rounded-md py-1.5 text-start"
        >
          <Plus className="text-muted-foreground size-4" />
          {m("create_view")}
        </Item>
      )}
    </div>
  );
}

function RadioIndicator({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "border-input flex size-4 shrink-0 items-center justify-center rounded-full border",
        checked && "border-primary",
      )}
    >
      {checked && <span className="bg-primary size-2 rounded-full" />}
    </span>
  );
}

/**
 * Two steps, both visible: pick the order, then pick the field. Changing the order re-sorts the
 * current field at once; with no field picked it sets the order the next pick uses.
 */
function SortMenu({ sort, compact }: { sort: FilterMenuSort; compact?: boolean }) {
  const m = useMessages(MESSAGES);
  const [pendingDir, setPendingDir] = useState<"asc" | "desc">("asc");
  const dir = sort.value?.dir ?? pendingDir;
  const active = sort.fields.find((f) => f.id === sort.value?.id);
  const isDefault =
    Boolean(sort.value) &&
    sort.value?.id === sort.defaultValue?.id &&
    sort.value?.dir === sort.defaultValue?.dir;
  const isActive = Boolean(active) && !isDefault;
  function setDir(next: "asc" | "desc") {
    setPendingDir(next);
    if (sort.value) sort.onChange({ id: sort.value.id, dir: next });
  }
  return (
    <ButtonGroup className={cn("shrink-0 rounded-lg", isActive && "bg-primary/10")}>
      <Popover>
        <PopoverTrigger
          render={<Button type="button" variant="outline" size="chip" className={cn(isActive && "border-e-0")} />}
        >
          {m("sort")}
          {active ? `: ${active.label}` : ""}
          {active && (dir === "desc" ? <ArrowDown className="size-3.5" /> : <ArrowUp className="size-3.5" />)}
          {!compact && !isActive && <ChevronDown data-icon="inline-end" className="size-4" />}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-56 overflow-hidden p-1">
          <div className="flex items-center justify-between py-1 ps-2 pe-2">
            <span className="text-muted-foreground text-xs font-medium">{m("order")}</span>
            {isActive && (
              <Button
                type="button"
                variant="link"
                size="xs"
                onClick={() => sort.onChange(null)}
                className="h-auto p-0 text-xs font-medium"
              >
                {m("clear")}
              </Button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1 px-1 pb-2">
            {(["asc", "desc"] as const).map((d) => (
              <Button
                key={d}
                type="button"
                size="sm"
                variant="outline"
                aria-pressed={dir === d}
                onClick={() => setDir(d)}
                className={cn(dir === d && "border-primary bg-primary/10 text-primary")}
              >
                {d === "asc" ? <ArrowUp data-icon="inline-start" /> : <ArrowDown data-icon="inline-start" />}
                {d === "asc" ? m("ascending") : m("descending")}
              </Button>
            ))}
          </div>
          <Separator className="mb-1" />
          <div className="text-muted-foreground px-2 py-1 text-xs font-medium">{m("sort_by")}</div>
          <div role="radiogroup" aria-label={m("sort_by")}>
            {sort.fields.map((field) => {
              const checked = sort.value?.id === field.id;
              return (
                <button
                  key={field.id}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  onClick={() => sort.onChange({ id: field.id, dir })}
                  className="hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none"
                >
                  <RadioIndicator checked={checked} />
                  <span className="truncate">{field.label}</span>
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
      {isActive && (
        <Button
          type="button"
          variant="outline"
          size="icon-chip"
          aria-label={m("clear_sort")}
          onClick={() => sort.onChange(null)}
        >
          <X />
        </Button>
      )}
    </ButtonGroup>
  );
}

function ManageViewsDialog({
  open,
  onOpenChange,
  savedViews,
  activeViewId,
  onRenameView,
  onDeleteView,
  onSetDefaultView,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  savedViews: FilterMenuSavedView[];
  activeViewId?: string;
  onRenameView?: (id: string, name: string) => void;
  onDeleteView?: (id: string) => void;
  onSetDefaultView?: (id: string) => void;
}) {
  const m = useMessages(MESSAGES);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  function commit(id: string) {
    if (name.trim() && onRenameView) onRenameView(id, name.trim());
    setEditingId(null);
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{m("manage_views")}</DialogTitle>
          <DialogDescription>{m("manage_views_description")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-1">
          {savedViews.map((view) => (
            <div
              key={view.id}
              className={cn(
                "flex items-center gap-1 rounded-md px-2 py-1.5",
                view.id === activeViewId ? "bg-primary/10" : "hover:bg-muted/60",
              )}
            >
              {editingId === view.id ? (
                <Input
                  autoFocus
                  aria-label={m("rename")}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => commit(view.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commit(view.id);
                    if (e.key === "Escape") setEditingId(null);
                  }}
                  className="h-7 flex-1"
                />
              ) : (
                <span className="flex-1 truncate text-sm">{view.label}</span>
              )}
              {onRenameView && !view.builtIn && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label={`${m("rename")} ${view.label}`}
                  onClick={() => {
                    setEditingId(view.id);
                    setName(view.label);
                  }}
                >
                  <Pencil className="size-3.5" />
                </Button>
              )}
              {onDeleteView && !view.builtIn && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="hover:text-destructive size-7"
                  aria-label={`${m("delete_view")} ${view.label}`}
                  onClick={() => onDeleteView(view.id)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              )}
              {onSetDefaultView && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label={`${m("set_default")}: ${view.label}`}
                  onClick={() => onSetDefaultView(view.id)}
                >
                  <Bookmark className={cn("size-3.5", view.isDefault && "fill-primary text-primary")} />
                </Button>
              )}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FiltersButtonContent() {
  const m = useMessages(MESSAGES);
  return (
    <>
      <ListFilter data-icon="inline-start" className="size-4" />
      {m("filters")}
    </>
  );
}

function SavedViewsButtonContent({ activeLabel }: { activeLabel?: string }) {
  const m = useMessages(MESSAGES);
  return (
    <>
      <Bookmark data-icon="inline-start" className="size-4" />
      {activeLabel ? `${m("view")} ${activeLabel}` : m("saved_views")}
      <ChevronDown data-icon="inline-end" className="size-4" />
    </>
  );
}

// CustomizeMenu is not currently used but kept for future implementation
// function CustomizeMenu({
//   pillGroups,
//   pinnedFields,
//   onChange,
// }: {
//   pillGroups: Array<{ label: string; fields: PillField[] }>;
//   pinnedFields: string[];
//   onChange: (fieldIds: string[]) => void;
// }) {
//   return (
//     <DropdownMenu modal={false}>
//       <DropdownMenuTrigger
//         render={
//           <Button
//             type="button"
//             variant="ghost"
//             size="icon-chip"
//             aria-label={m("customize_filters")}
//           />
//         }
//       >
//         <SlidersHorizontal className="size-4" />
//       </DropdownMenuTrigger>
//       <DropdownMenuContent align="end" className="w-52">
//         <div className="flex items-center justify-between px-1.5 py-1">
//           <span className="text-muted-foreground text-xs font-medium">
//             {m("customize_menu")}
//           </span>
//           {pinnedFields.length > 0 && (
//             <Button type="button" variant="link" size="xs" onClick={() => onChange([])}>
//               {m("clear_all")}
//             </Button>
//           )}
//         </div>
//         {pillGroups.map((group, i) => (
//           <Fragment key={group.label}>
//             <DropdownMenuGroup className={i > 0 ? "mt-4" : undefined}>
//               <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
//               {group.fields.map((field) => {
//                 const checked = pinnedFields.includes(field.id);
//                 return (
//                   <DropdownMenuCheckboxItem
//                     key={field.id}
//                     checked={checked}
//                     onClick={() => {
//                       const next = checked
//                         ? pinnedFields.filter((id) => id !== field.id)
//                         : [...pinnedFields, field.id];
//                       onChange(next);
//                     }}
//                   >
//                     {field.label}
//                   </DropdownMenuCheckboxItem>
//                 );
//               })}
//             </DropdownMenuGroup>
//           </Fragment>
//         ))}
//       </DropdownMenuContent>
//     </DropdownMenu>
//   );
// }

/**
 * Filter pills with a two-pane "Filters" menu and saved views. Pills that don't
 * fit the block's width collapse into overflow; below `lg` viewports the row
 * becomes a "Filters" button that opens a full-screen takeover.
 */
export function FilterMenu({
  data,
  value,
  onValueChange,
  onClearAll,
  onSelectView,
  onCreateView,
  activeViewId,
  onRenameView,
  onDeleteView,
  onSetDefaultView,
  sort,
  pinnedFields,
  onPinnedFieldsChange,
}: FilterMenuProps) {
  const m = useMessages(MESSAGES);
  const { groups, savedViews } = data;
  const fields = groups.flatMap((g) => g.fields);
  const keywordFields = fields.filter((field) => field.type === "keyword");
  const pillFields = fields.filter((field): field is PillField => field.type !== "keyword");
  const pillGroups = groups
    .map((g) => ({
      label: g.label,
      fields: g.fields.filter((f): f is PillField => f.type !== "keyword"),
    }))
    .filter((g) => g.fields.length > 0);

  const [menuFieldId, setMenuFieldId] = useState(pillFields[0]?.id ?? "");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mobileFieldId, setMobileFieldId] = useState<string | null>(null);
  const [mobileSavedViewsOpen, setMobileSavedViewsOpen] = useState(false);
  const [createViewOpen, setCreateViewOpen] = useState(false);
  const [manageViewsOpen, setManageViewsOpen] = useState(false);
  const [openPillId, setOpenPillId] = useState<string | null>(null);

  function setField(fieldId: string, next: FilterMenuFieldValue | undefined) {
    const updated = { ...value };
    if (next === undefined) delete updated[fieldId];
    else updated[fieldId] = next;
    onValueChange(updated);
  }

  const handlers: FieldHandlers = {
    onToggleOption(fieldId, optionId) {
      const selected = selectedOptions(value, fieldId);
      const next = selected.includes(optionId)
        ? selected.filter((id) => id !== optionId)
        : [...selected, optionId];
      setField(fieldId, next.length > 0 ? next : undefined);
    },
    onSelectAllOptions(fieldId, allOptionIds) {
      const selected = selectedOptions(value, fieldId);
      const allSelected = allOptionIds.every((id) => selected.includes(id));
      setField(fieldId, allSelected ? undefined : allOptionIds);
    },
    onRangeChange(field, [min, max]) {
      setField(field.id, min === field.min && max === field.max ? undefined : { min, max });
    },
    onKeywordChange(fieldId, keyword) {
      setField(fieldId, keyword.trim() ? keyword : undefined);
    },
    onDateRangeChange(fieldId, range) {
      setField(fieldId, range);
    },
    onClearField(fieldId) {
      setField(fieldId, undefined);
    },
  };

  const handleClearAll = onClearAll ?? (() => onValueChange({}));
  const appliedCount = fields.filter((field) => isApplied(field, value)).length;
  // Keyed by field so the same label under two fields stays distinct.
  const appliedFilters = fields.flatMap((field) =>
    appliedLabels(field, value, m).map((label) => ({ key: `${field.id}:${label}`, label })),
  );

  // Without an app-controlled `pinnedFields`, `field.pinned` seeds at most
  // DEFAULT_MAX_PINNED pills. Once the user picks their own, only the row's
  // width limits how many show.
  const defaultPinnedIds = new Set(
    pillFields
      .filter((field) => field.pinned)
      .slice(0, DEFAULT_MAX_PINNED)
      .map((field) => field.id),
  );
  const isEffectivelyPinned = (field: PillField) =>
    pinnedFields !== undefined ? pinnedFields.includes(field.id) : defaultPinnedIds.has(field.id);
  // Applied pills first, then idle pinned ones, in one list so a pill that
  // gains a value moves rather than remounts. A pill with its dropdown open
  // stays put even once cleared, so the menu doesn't close under the user.
  const showsAsApplied = (field: PillField) =>
    isApplied(field, value) || (field.id === openPillId && !isEffectivelyPinned(field));
  const appliedPills = pillFields.filter(showsAsApplied);
  const idlePinnedPills = pillFields.filter(
    (field) => isEffectivelyPinned(field) && !showsAsApplied(field),
  );

  // The desktop row stays on one line (see `fitRow`). Widths come from an
  // off-screen mirror of every pill, since the live row shows only the last fit.
  const rowRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const leadRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ applied: appliedPills.length, idle: idlePinnedPills.length });

  useLayoutEffect(() => {
    const row = rowRef.current;
    const mirror = mirrorRef.current;
    const lead = leadRef.current;
    const tail = tailRef.current;
    if (!row || !mirror || !lead || !tail) return;

    const appliedTotal = appliedPills.length;
    const idleTotal = idlePinnedPills.length;

    function apply() {
      // Hidden (below `lg`) or not laid out: show everything until it has a width.
      if (row!.clientWidth === 0) {
        setFit({ applied: appliedTotal, idle: idleTotal });
        return;
      }
      const widths = Array.from(mirror!.children, (child) => (child as HTMLElement).offsetWidth);
      const withGap = (width: number) => (width > 0 ? width + ROW_GAP : 0);
      const next = fitRow({
        applied: widths.slice(0, appliedTotal),
        idle: widths.slice(appliedTotal, appliedTotal + idleTotal),
        // The mirror's "+N more" shows the largest count, so this never under-reserves.
        overflow: widths.at(-1) ?? 0,
        budget: row!.clientWidth - withGap(lead!.offsetWidth) - withGap(tail!.offsetWidth),
        gap: ROW_GAP,
      });
      setFit((prev) => (prev.applied === next.applied && prev.idle === next.idle ? prev : next));
    }

    apply();
    // The mirror, lead and tail can change width after first paint (font
    // swap, a pill's label changing) without the row resizing.
    const observer = new ResizeObserver(apply);
    for (const element of [row, mirror, lead, tail]) observer.observe(element);
    return () => observer.disconnect();
  }, [appliedPills.length, idlePinnedPills.length]);

  // Never slice off the pill whose dropdown is open, or it closes under the user.
  const openAppliedIndex = appliedPills.findIndex((field) => field.id === openPillId);
  const openIdleIndex = idlePinnedPills.findIndex((field) => field.id === openPillId);
  const visibleApplied = appliedPills.slice(0, Math.max(fit.applied, openAppliedIndex + 1));
  const visibleIdle = idlePinnedPills.slice(0, Math.max(fit.idle, openIdleIndex + 1));
  // Pinned pills that don't fit join the applied ones behind "+ N more".
  const overflowCount =
    appliedPills.length - visibleApplied.length + idlePinnedPills.length - visibleIdle.length;

  function handlePillOpenChange(fieldId: string, open: boolean) {
    setOpenPillId((current) => (open ? fieldId : current === fieldId ? null : current));
  }

  function handleMobileFiltersOpenChange(next: boolean) {
    setMobileFiltersOpen(next);
    if (!next) setMobileFieldId(null);
  }

  const mobileField = mobileFieldId ? fields.find((field) => field.id === mobileFieldId) : null;
  const mobileClear = !mobileField &&
    appliedCount > 0 && {
      label: m("clear_all"),
      onClick: handleClearAll,
    };

  const effectivePinnedFields = pillFields.filter((f) => isEffectivelyPinned(f)).map((f) => f.id);

  const megaMenuProps: MegaMenuProps = {
    groups: pillGroups,
    activeFieldId: menuFieldId,
    onActiveFieldChange: setMenuFieldId,
    value,
    handlers,
    pinnedFields: onPinnedFieldsChange ? (pinnedFields ?? effectivePinnedFields) : undefined,
    onPinnedFieldsChange,
  };

  const hasSavedViews = (onSelectView && savedViews.length > 0) || onCreateView;
  const openCreateView = onCreateView ? () => setCreateViewOpen(true) : undefined;

  const canManageViews = Boolean(onRenameView || onDeleteView || onSetDefaultView);
  const activeViewLabel = savedViews.find((v) => v.id === activeViewId)?.label;
  const hasLead = keywordFields.length > 0 || hasSavedViews || Boolean(sort) || pillFields.length > 0;

  const savedViewsMenu = hasSavedViews && (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger render={<Button type="button" variant="outline" size="chip" />}>
        <SavedViewsButtonContent activeLabel={activeViewLabel} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        {onSelectView &&
          savedViews.map((view) => (
            <DropdownMenuItem
              key={view.id}
              className="py-1.5"
              onClick={() => onSelectView(view.id)}
            >
              {view.label}
              {view.id === activeViewId && <Check className="text-muted-foreground ms-auto size-4" />}
            </DropdownMenuItem>
          ))}
        {(openCreateView || canManageViews) && onSelectView && savedViews.length > 0 && (
          <DropdownMenuSeparator />
        )}
        {openCreateView && (
          <DropdownMenuItem className="py-1.5" onClick={openCreateView}>
            <Plus className="text-muted-foreground size-4" />
            {m("create_view")}
          </DropdownMenuItem>
        )}
        {canManageViews && (
          <DropdownMenuItem className="py-1.5" onClick={() => setManageViewsOpen(true)}>
            <Pencil className="text-muted-foreground size-4" />
            {m("manage_views")}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const filtersMenu = () =>
    pillFields.length > 0 && (
      <Popover>
        <PopoverTrigger render={<Button type="button" variant="outline" size="chip" />}>
          <FiltersButtonContent />
        </PopoverTrigger>
        <FilterMegaMenuContent {...megaMenuProps} />
      </Popover>
    );

  const keywordInputs = keywordFields.map((field) => (
    <KeywordInput
      key={field.id}
      field={field}
      value={value}
      onKeywordChange={handlers.onKeywordChange}
    />
  ));

  const clearAll = appliedCount > 0 && (
    <Button type="button" variant="link" size="sm" className="h-8" onClick={handleClearAll}>
      {m("clear_all")}
    </Button>
  );

  return (
    // `min-w-0 flex-1`: fill the parent and no more, so `fitRow` budgets against the parent's width.
    // The takeover is viewport-based (`lg`) on purpose: full screen only makes sense on small screens.
    <div className="min-w-0 flex-1">
      <div
        ref={rowRef}
        data-slot="filter-menu-row"
        className="relative hidden items-center gap-2 lg:flex"
      >
        {/* Every pill at full size, off-screen and inert, for the fitting pass. */}
        <div
          ref={mirrorRef}
          aria-hidden
          inert
          className="pointer-events-none invisible absolute start-0 top-0 flex items-center gap-2"
        >
          {[...appliedPills, ...idlePinnedPills].map((field) => (
            <FieldChip
              key={field.id}
              field={field}
              value={value}
              handlers={handlers}
              onOpenChange={() => {}}
            />
          ))}
          <OverflowTrigger
            count={appliedPills.length + idlePinnedPills.length}
            {...megaMenuProps}
          />
        </div>

        <div ref={leadRef} className={cn("flex shrink-0 items-center gap-2", !hasLead && "hidden")}>
          {keywordInputs}

          {savedViewsMenu}

          {sort && <SortMenu sort={sort} />}

          {(hasSavedViews || Boolean(sort) || keywordFields.length > 0) && pillFields.length > 0 && (
            <Separator orientation="vertical" className="mx-1 h-6 self-center!" />
          )}

          {filtersMenu()}
        </div>

        {[...visibleApplied, ...visibleIdle].map((field) => (
          <FieldChip
            key={field.id}
            field={field}
            value={value}
            handlers={handlers}
            onOpenChange={handlePillOpenChange}
          />
        ))}

        {overflowCount > 0 && <OverflowTrigger count={overflowCount} {...megaMenuProps} />}

        {/* The pills are budgeted against what the lead and tail leave. */}
        <div
          ref={tailRef}
          className={cn("flex shrink-0 items-center gap-2", !clearAll && "hidden")}
        >
          {clearAll}
        </div>
      </div>

      <div data-slot="filter-menu-compact" className="flex items-center gap-2 lg:hidden">
        {hasSavedViews && (
          <FullScreenDialog
            open={mobileSavedViewsOpen}
            onOpenChange={setMobileSavedViewsOpen}
            trigger={
              <Button type="button" variant="outline" size="chip">
                {activeViewLabel ? `${m("view")} ${activeViewLabel}` : m("saved_views")}
              </Button>
            }
            closeLabel={m("close_saved_views")}
            title={m("saved_views")}
          >
            <SavedViewRows
              savedViews={savedViews}
              activeViewId={activeViewId}
              onManageViews={
                canManageViews
                  ? () => {
                      setMobileSavedViewsOpen(false);
                      setManageViewsOpen(true);
                    }
                  : undefined
              }
              onSelectView={
                onSelectView &&
                ((id) => {
                  onSelectView(id);
                  setMobileSavedViewsOpen(false);
                })
              }
              onCreateView={openCreateView}
            />
          </FullScreenDialog>
        )}

        {sort && <SortMenu sort={sort} compact />}

        <FullScreenDialog
          open={mobileFiltersOpen}
          onOpenChange={handleMobileFiltersOpenChange}
          trigger={
            <Button type="button" variant="outline" size="chip">
              <ListFilter data-icon="inline-start" className="size-4" />
              {m("filters")}
              {appliedCount > 0 && <Badge className={COUNT_BADGE}>{appliedCount}</Badge>}
            </Button>
          }
          closeLabel={m("close_filters")}
          leading={
            mobileField && (
              <BackArrow label={m("back_to_filters")} onClick={() => setMobileFieldId(null)} />
            )
          }
          title={mobileField ? mobileField.label : m("filters")}
          trailing={
            mobileClear && (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={mobileClear.onClick}
                className="h-auto shrink-0 p-0 text-sm font-medium"
              >
                {mobileClear.label}
              </Button>
            )
          }
        >
          {mobileField ? (
            <MobileFieldValues field={mobileField} value={value} handlers={handlers} />
          ) : (
            <MobileFieldList
              groups={groups}
              value={value}
              handlers={handlers}
              onFieldSelect={setMobileFieldId}
            />
          )}
        </FullScreenDialog>

        {appliedCount > 0 && (
          <Button type="button" variant="link" size="xs" onClick={handleClearAll} className="ps-0">
            {m("clear_all")}
          </Button>
        )}
      </div>

      {canManageViews && (
        <ManageViewsDialog
          open={manageViewsOpen}
          onOpenChange={setManageViewsOpen}
          savedViews={savedViews}
          activeViewId={activeViewId}
          onRenameView={onRenameView}
          onDeleteView={onDeleteView}
          onSetDefaultView={onSetDefaultView}
        />
      )}

      {onCreateView && (
        <CreateViewDialog
          open={createViewOpen}
          onOpenChange={setCreateViewOpen}
          appliedFilters={appliedFilters}
          onSave={onCreateView}
        />
      )}
    </div>
  );
}

function FilterMenuSkeleton() {
  const m = useMessages(MESSAGES);
  return (
    <output aria-busy="true" aria-label={m("loading")} className="flex items-center gap-2">
      <Skeleton className="h-8 w-28 rounded-lg" />
      <Skeleton className="h-8 w-24 rounded-lg" />
      <Skeleton className="h-8 w-28 rounded-lg" />
      <Skeleton className="ms-1 h-6 w-px" />
      <Skeleton className="h-8 w-32 rounded-lg" />
      <Skeleton className="h-8 w-24 rounded-lg" />
    </output>
  );
}

FilterMenu.Skeleton = FilterMenuSkeleton;

// ---------------------------------------------------------------------------
// Flyout variant — single-column list, per-field submenu flies out to the right
// ---------------------------------------------------------------------------

export interface FilterMenuGroup {
  label: string;
  fields: (FilterMenuOptionsField | FilterMenuRangeField)[];
}

export interface FilterFlyoutMenuProps {
  groups: FilterMenuGroup[];
  value: FilterMenuValue;
  onValueChange: (value: FilterMenuValue) => void;
}

function FlyoutFieldRow({
  field,
  value,
  handlers,
  isOpen,
  onOpen,
  onClose,
}: {
  field: FilterMenuOptionsField | FilterMenuRangeField;
  value: FilterMenuValue;
  handlers: FieldHandlers;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const m = useMessages(MESSAGES);
  return (
    <Popover open={isOpen} onOpenChange={(open) => (open ? onOpen() : onClose())}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={field.label}
            onPointerEnter={onOpen}
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none",
              isOpen ? "bg-muted text-foreground" : "hover:bg-accent hover:text-accent-foreground",
            )}
          />
        }
      >
        <span className="flex-1 truncate text-start">{field.label}</span>
        <ChevronRight className="text-muted-foreground size-4 shrink-0 rtl:rotate-180" />
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={-8}
        alignOffset={-6}
        className={cn("overflow-hidden p-1", field.type === "range" ? "w-72" : "w-48")}
      >
        {field.type === "range" ? (
          <FieldRangeFilter field={field} value={value} onRangeChange={handlers.onRangeChange} />
        ) : (
          <>
            {(() => {
              const selected = selectedOptions(value, field.id);
              const allOptionIds = field.options.map((o) => o.id);
              const allSelected =
                allOptionIds.length > 0 && allOptionIds.every((id) => selected.includes(id));
              return (
                <>
                  <div className="flex justify-end gap-2 py-1 ps-1.5 pe-2">
                    {allOptionIds.length > 0 && !allSelected && (
                      <Button
                        type="button"
                        variant="link"
                        size="xs"
                        onClick={() => handlers.onSelectAllOptions(field.id, allOptionIds)}
                        className="h-auto p-0 text-xs font-medium"
                      >
                        {m("select_all")}
                      </Button>
                    )}
                    {selected.length > 0 && (
                      <Button
                        type="button"
                        variant="link"
                        size="xs"
                        onClick={() => handlers.onClearField(field.id)}
                        className="h-auto p-0 text-xs font-medium"
                      >
                        {m("clear")}
                      </Button>
                    )}
                  </div>
                  {field.options.length === 0 ? <NoOptions /> : null}
                  {field.options.map((option) => {
                    const checked = selected.includes(option.id);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => handlers.onToggleOption(field.id, option.id)}
                        className="hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none"
                      >
                        <CheckIndicator checked={checked} />
                        <span className="truncate">{option.label}</span>
                      </button>
                    );
                  })}
                </>
              );
            })()}
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

function FilterFlyoutMenuContent({
  groups,
  value,
  handlers,
}: {
  groups: FilterMenuGroup[];
  value: FilterMenuValue;
  handlers: FieldHandlers;
}) {
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);

  return (
    <PopoverContent align="start" className="w-52 overflow-hidden p-1">
      {groups.map((group) => (
        <div key={group.label}>
          <div className="text-muted-foreground px-2 py-1.5 text-xs font-medium">{group.label}</div>
          {group.fields.map((field) => (
            <FlyoutFieldRow
              key={field.id}
              field={field}
              value={value}
              handlers={handlers}
              isOpen={activeFieldId === field.id}
              onOpen={() => setActiveFieldId(field.id)}
              onClose={() => setActiveFieldId(null)}
            />
          ))}
        </div>
      ))}
    </PopoverContent>
  );
}

export function FilterFlyoutMenu({ groups, value, onValueChange }: FilterFlyoutMenuProps) {
  function setField(fieldId: string, next: FilterMenuFieldValue | undefined) {
    const updated = { ...value };
    if (next === undefined) delete updated[fieldId];
    else updated[fieldId] = next;
    onValueChange(updated);
  }

  const handlers: FieldHandlers = {
    onToggleOption(fieldId, optionId) {
      const selected = selectedOptions(value, fieldId);
      const next = selected.includes(optionId)
        ? selected.filter((id) => id !== optionId)
        : [...selected, optionId];
      setField(fieldId, next.length > 0 ? next : undefined);
    },
    onSelectAllOptions(fieldId, allOptionIds) {
      const selected = selectedOptions(value, fieldId);
      const allSelected = allOptionIds.every((id) => selected.includes(id));
      setField(fieldId, allSelected ? undefined : allOptionIds);
    },
    onRangeChange(field, [min, max]) {
      setField(field.id, min === field.min && max === field.max ? undefined : { min, max });
    },
    onKeywordChange() {},
    onDateRangeChange() {},
    onClearField(fieldId) {
      setField(fieldId, undefined);
    },
  };

  return (
    <Popover>
      <PopoverTrigger render={<Button type="button" variant="outline" size="chip" />}>
        <FiltersButtonContent />
      </PopoverTrigger>
      <FilterFlyoutMenuContent groups={groups} value={value} handlers={handlers} />
    </Popover>
  );
}
