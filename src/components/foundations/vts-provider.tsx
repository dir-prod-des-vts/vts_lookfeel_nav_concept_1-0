// Synced from reimagined @ 149b3d52 (design-system/src/foundations/vts-provider.tsx). Edit only to fix imports.
import {
  createContext,
  createElement,
  use,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
} from "react";

/** `href` is an app route path, e.g. "/leases"; the app's link resolves it. */
export type VtsLinkProps = Omit<ComponentProps<"a">, "href"> & { href: string };

export type VtsLinkComponent = ComponentType<VtsLinkProps>;

export type MessageValues = Record<string, string | number>;

/** i18next's `t`: returns `defaultValue` (the English copy), interpolated, when the key has no translation. */
export type VtsTranslate = (
  key: string,
  options: MessageValues & { defaultValue: string },
) => string;

export interface VtsProviderProps {
  /** Renders every DS link. Defaults to a plain `<a>`. */
  link?: VtsLinkComponent;
  /** Looks up DS copy. Defaults to English. */
  translate?: VtsTranslate;
  children: ReactNode;
}

interface VtsContextValue {
  link: VtsLinkComponent;
  translate: VtsTranslate;
}

function PlainLink(props: VtsLinkProps) {
  // oxlint-disable-next-line jsx-a11y/anchor-has-content -- content arrives through `children`.
  return <a {...props} />;
}

const untranslated: VtsTranslate = (_key, { defaultValue, ...values }) =>
  interpolate(defaultValue, values);

const VtsContext = createContext<VtsContextValue>({ link: PlainLink, translate: untranslated });

/**
 * Hands the DS what it can't import: the app's router link and translations.
 * Without it components render plain links and English copy.
 */
export function VtsProvider({
  link = PlainLink,
  translate = untranslated,
  children,
}: VtsProviderProps) {
  return <VtsContext value={{ link, translate }}>{children}</VtsContext>;
}

/** A link through the app's router. Use it for every DS link, including as a `render` target. */
export function VtsLink(props: VtsLinkProps) {
  return createElement(use(VtsContext).link, props);
}

export interface MessageCatalog<M extends Record<string, string>> {
  namespace: string;
  messages: M;
}

/**
 * A component's fixed UI copy, in English. Each key is looked up as
 * `design_system.<namespace>.<key>`; `{{ name }}` placeholders take values. For a count, define
 * `<key>_one` and `<key>_other` and pass `{ count }`.
 */
export function defineMessages<const M extends Record<string, string>>(
  namespace: string,
  messages: M,
): MessageCatalog<M> {
  return { namespace, messages };
}

/** A catalog key without its plural suffix: `row_count_one` and `row_count_other` are both `row_count`. */
export type MessageKey<K extends string> = K extends `${infer Base}_${"one" | "other"}` ? Base : K;

export type MessageLookup<M extends Record<string, string>> = (
  key: MessageKey<keyof M & string>,
  values?: MessageValues,
) => string;

const pluralRules = new Intl.PluralRules("en-US");

export function useMessages<M extends Record<string, string>>({
  namespace,
  messages,
}: MessageCatalog<M>): MessageLookup<M> {
  const { translate } = use(VtsContext);

  return (key, values) => {
    const lookup: Record<string, string | undefined> = messages;
    // A `count` picks the English plural form (`<key>_one` / `<key>_other`). The app's `translate`
    // gets the bare key and `count`, so each locale resolves its own plural forms.
    const form = typeof values?.count === "number" ? pluralRules.select(values.count) : null;
    const defaultValue =
      (form && (lookup[`${key}_${form}`] ?? lookup[`${key}_other`])) ?? lookup[key] ?? key;

    return translate(`design_system.${namespace}.${key}`, { ...values, defaultValue });
  };
}

function interpolate(template: string, values: MessageValues = {}): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );
}
