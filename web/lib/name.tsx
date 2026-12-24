/** A name on a line of its own. It is read in its own direction, so that a long Hebrew
 *  name is cut at its end as well, but it always starts on the left like its neighbours. */
export function Name({ children, className = "" }: { children: string; className?: string }) {
  return <bdi className={`block w-fit max-w-full truncate ${className}`}>{children}</bdi>;
}
