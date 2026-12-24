/** Stands in for next/link, which some of the app's components import. */
export default function Link(props: React.ComponentProps<"a">) {
  return <a {...props} />;
}
