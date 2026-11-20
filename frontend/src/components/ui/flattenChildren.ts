import {Children, cloneElement, Fragment, isValidElement, ReactElement, ReactNode} from 'react'

/**
 * Die Kinder als flache Liste: Fragmente werden aufgelöst, leere Kinder (`false`, `null`) fallen
 * weg. `Children.toArray` allein behandelt ein `<>…</>` als EIN Kind — eine Einstellungszeile, die
 * per Fragment mehrere Zeilen liefert, bekam dann keine Trennlinien dazwischen.
 */
export function flattenChildren(children: ReactNode): ReactNode[] {
    const result: ReactNode[] = []
    const visit = (node: ReactNode, prefix: string) => {
        Children.toArray(node).forEach((child, index) => {
            if (isValidElement(child) && child.type === Fragment) {
                const fragment = child as ReactElement<{children?: ReactNode}>
                visit(fragment.props.children, `${prefix}${String(child.key ?? index)}.`)
            } else if (isValidElement(child)) {
                // Schlüssel eindeutig halten, wenn mehrere Fragmente gleiche Schlüssel tragen.
                result.push(cloneElement(child, {key: `${prefix}${String(child.key ?? index)}`}))
            } else if (child !== '') {
                result.push(child)
            }
        })
    }
    visit(children, '')
    return result
}
