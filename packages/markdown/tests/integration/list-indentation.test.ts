import { Blockquote } from '@tiptap/extension-blockquote'
import { CodeBlock } from '@tiptap/extension-code-block'
import { Document } from '@tiptap/extension-document'
import { BulletList, ListItem, OrderedList } from '@tiptap/extension-list'
import { Paragraph } from '@tiptap/extension-paragraph'
import { Text } from '@tiptap/extension-text'
import { MarkdownManager } from '@tiptap/markdown'
import { describe, expect, it } from 'vite-plus/test'

const manager = (indentation?: { style?: 'space' | 'tab'; size?: number }) =>
  new MarkdownManager({
    extensions: [Document, Paragraph, Text, BulletList, OrderedList, ListItem],
    ...(indentation ? { indentation } : {}),
  } as any)

const roundTrip = (mm: MarkdownManager, markdown: string) => mm.serialize(mm.parse(markdown) as any)

const ordered = ['1. one', '   1. inner', '2. two'].join('\n')
const orderedWide = ['10. ten', '    1. inner', '11. eleven'].join('\n')
const bullet = ['- one', '  - inner', '- two'].join('\n')

const txt = (value: string) => ({ type: 'text', text: value })
const para = (value: string) => ({ type: 'paragraph', content: [txt(value)] })
const li = (...content: unknown[]) => ({ type: 'listItem', content })
const ul = (...items: unknown[]) => ({ type: 'bulletList', content: items })
const ol = (...items: unknown[]) => ({ type: 'orderedList', content: items })
const olAttrs = (attrs: Record<string, unknown> | undefined, ...items: unknown[]) => ({
  type: 'orderedList',
  attrs,
  content: items,
})
const doc = (...content: unknown[]) => ({ type: 'doc', content })

describe('list indentation on parse', () => {
  it('keeps bullets under an ordered item flat at 4 spaces (upstream example)', () => {
    const markdown = [
      '1. Item one',
      '    - a',
      '    - b',
      '    - c',
      '2. Item two',
      '    - d',
      '    - e',
    ].join('\n')

    expect(manager().parse(markdown)).toEqual(
      doc(
        ol(
          li(para('Item one'), ul(li(para('a')), li(para('b')), li(para('c')))),
          li(para('Item two'), ul(li(para('d')), li(para('e')))),
        ),
      ),
    )
  })

  it('keeps bullets under an ordered item flat at 5 spaces', () => {
    const markdown = [
      '1. Item one',
      '     - a',
      '     - b',
      '     - c',
      '2. Item two',
      '     - d',
      '     - e',
    ].join('\n')

    expect(manager().parse(markdown)).toEqual(
      doc(
        ol(
          li(para('Item one'), ul(li(para('a')), li(para('b')), li(para('c')))),
          li(para('Item two'), ul(li(para('d')), li(para('e')))),
        ),
      ),
    )
  })

  for (const indent of ['   ', '      ']) {
    it(`keeps bullets under an ordered item flat at ${indent.length} spaces`, () => {
      const markdown = [
        '1. Item one',
        `${indent}- a`,
        `${indent}- b`,
        '2. Item two',
        `${indent}- c`,
      ].join('\n')

      expect(manager().parse(markdown)).toEqual(
        doc(
          ol(
            li(para('Item one'), ul(li(para('a')), li(para('b')))),
            li(para('Item two'), ul(li(para('c')))),
          ),
        ),
      )
    })
  }

  it('nests a bullet indented past the previous bullet marker', () => {
    const markdown = ['1. Item', '    - a', '      - a1', '    - b'].join('\n')

    expect(manager().parse(markdown)).toEqual(
      doc(ol(li(para('Item'), ul(li(para('a'), ul(li(para('a1')))), li(para('b')))))),
    )
  })

  it('parses an ordered sublist under an ordered item as one nested ordered list', () => {
    const markdown = ['1. Item', '    1. a', '    2. b'].join('\n')

    expect(manager().parse(markdown)).toEqual(
      doc(ol(li(para('Item'), ol(li(para('a')), li(para('b')))))),
    )
  })

  it.each([
    ['10. ', '11. ', { start: 10 }],
    ['1) ', '2) ', undefined],
    ['a. ', 'b. ', { type: 'a' }],
  ])('keeps bullets flat under items marked %j', (first, second, attrs) => {
    const markdown = [
      `${first}Item one`,
      '    - a',
      '    - b',
      '    - c',
      `${second}Item two`,
      '     - d',
      '     - e',
    ].join('\n')

    expect(manager().parse(markdown)).toEqual(
      doc(
        olAttrs(
          attrs,
          li(para('Item one'), ul(li(para('a')), li(para('b')), li(para('c')))),
          li(para('Item two'), ul(li(para('d')), li(para('e')))),
        ),
      ),
    )
  })

  it('nests a bullet under a non-numeric ordered item', () => {
    const markdown = ['a. Item', '    - a', '      - a1', '    - b'].join('\n')

    expect(manager().parse(markdown)).toEqual(
      doc(
        olAttrs(
          { type: 'a' },
          li(para('Item'), ul(li(para('a'), ul(li(para('a1')))), li(para('b')))),
        ),
      ),
    )
  })

  it('nests a third level under a bullet inside an ordered item', () => {
    const markdown = [
      '1. Item',
      '    - a',
      '      - a1',
      '        - a11',
      '      - a2',
      '    - b',
    ].join('\n')

    expect(manager().parse(markdown)).toEqual(
      doc(
        ol(
          li(
            para('Item'),
            ul(
              li(para('a'), ul(li(para('a1'), ul(li(para('a11')))), li(para('a2')))),
              li(para('b')),
            ),
          ),
        ),
      ),
    )
  })

  it('keeps bullets flat under a roman-numeral ordered item at 4 spaces', () => {
    const markdown = ['i. Item one', '    - a', '    - b', 'ii. Item two', '    - c'].join('\n')

    expect(manager().parse(markdown)).toEqual(
      doc(
        olAttrs(
          { type: 'i' },
          li(para('Item one'), ul(li(para('a')), li(para('b')))),
          li(para('Item two'), ul(li(para('c')))),
        ),
      ),
    )
  })

  it('nests a bullet under a roman-numeral ordered item', () => {
    const markdown = ['i. Item', '    - a', '      - a1', '    - b'].join('\n')

    expect(manager().parse(markdown)).toEqual(
      doc(
        olAttrs(
          { type: 'i' },
          li(para('Item'), ul(li(para('a'), ul(li(para('a1')))), li(para('b')))),
        ),
      ),
    )
  })

  it('keeps a paragraph after a blank line inside an ordered item', () => {
    const markdown = ['1. Item', '', '    more text', '2. Next'].join('\n')

    expect(manager().parse(markdown)).toEqual(
      doc(ol(li(para('Item'), para('more text')), li(para('Next')))),
    )
  })

  describe('other content inside an ordered item', () => {
    const blockManager = () =>
      new MarkdownManager({
        extensions: [
          Document,
          Paragraph,
          Text,
          Blockquote,
          CodeBlock,
          BulletList,
          OrderedList,
          ListItem,
        ],
      } as any)

    it('keeps a continuation line in the item paragraph', () => {
      const markdown = ['1. Item', '   continued', '2. Next'].join('\n')

      expect(blockManager().parse(markdown)).toEqual(
        doc(ol(li(para('Item\ncontinued')), li(para('Next')))),
      )
    })

    it('keeps a blockquote inside an ordered item', () => {
      const markdown = ['1. Item', '   > quoted', '2. Next'].join('\n')

      expect(blockManager().parse(markdown)).toEqual(
        doc(
          ol(li(para('Item'), { type: 'blockquote', content: [para('quoted')] }), li(para('Next'))),
        ),
      )
    })

    it('keeps the indentation inside a fenced code block in an ordered item', () => {
      const markdown = [
        '1. Item',
        '   ```js',
        '   const a = 1',
        '     nested()',
        '   ```',
        '2. Next',
      ].join('\n')

      expect(blockManager().parse(markdown)).toEqual(
        doc(
          ol(
            li(para('Item'), {
              type: 'codeBlock',
              attrs: { language: 'js' },
              content: [txt('const a = 1\n  nested()')],
            }),
            li(para('Next')),
          ),
        ),
      )
    })

    it('keeps the indentation inside an indented code block in an ordered item', () => {
      const markdown = ['1. Item', '', '       code line', '         deeper', '2. Next'].join('\n')

      expect(blockManager().parse(markdown)).toEqual(
        doc(
          ol(
            li(para('Item'), {
              type: 'codeBlock',
              attrs: { language: null },
              content: [txt('code line\n  deeper')],
            }),
            li(para('Next')),
          ),
        ),
      )
    })
  })
})

describe('list indentation on serialize', () => {
  it('indents a nested ordered list to the marker width', () => {
    expect(roundTrip(manager(), ordered)).toBe(ordered)
  })

  it('widens the indent for a marker wider than the indent size', () => {
    expect(roundTrip(manager({ style: 'space', size: 2 }), orderedWide)).toBe(orderedWide)
  })

  it('keeps a configured indent that is already past the marker', () => {
    expect(roundTrip(manager({ style: 'space', size: 4 }), ordered)).toBe(
      ['1. one', '    1. inner', '2. two'].join('\n'),
    )
  })

  it('keeps tab indentation on an ordered list, since a tab clears the marker', () => {
    expect(roundTrip(manager({ style: 'tab', size: 1 }), orderedWide)).toBe(
      ['10. ten', '\t1. inner', '11. eleven'].join('\n'),
    )
  })

  it('leaves bullet lists on the configured indent size', () => {
    expect(roundTrip(manager({ style: 'space', size: 4 }), bullet)).toBe(
      ['- one', '    - inner', '- two'].join('\n'),
    )
  })

  it('leaves bullet lists on tab indentation', () => {
    expect(roundTrip(manager({ style: 'tab', size: 1 }), bullet)).toBe(
      ['- one', '\t- inner', '- two'].join('\n'),
    )
  })
})
