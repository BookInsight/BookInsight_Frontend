import books from './data/libraryBooks.json' with { type: 'json' }

export function searchSimilarBooks({ title, category, target, purpose }, content) {
  const terms = new Set(
    [title, category, target, purpose, content]
      .join(' ')
      .toLowerCase()
      .match(/[가-힣a-z0-9]{2,}/g) ?? [],
  )

  return books
    .map((book) => {
      const text = `${book.title} ${book.category}`.toLowerCase()
      let score = 0
      for (const term of terms) {
        if (text.includes(term)) score += 1
      }
      return { book, score }
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || (b.book.loans ?? -1) - (a.book.loans ?? -1))
    .map(({ book }) => book)
}
