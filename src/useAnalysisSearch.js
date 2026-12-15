import { useEffect, useState } from 'react'

const sourceNames = {
  NLK_HOLDINGS: '국립중앙도서관',
  DATA4LIBRARY: '정보나루',
}

function toBook(book) {
  return {
    isbn: book.isbn13,
    title: book.title,
    publisher: book.publisher,
    category: book.subject,
    year: book.publication_year,
    cover: book.cover_url,
    reason: book.recommendation_reason,
    sources: (book.sources ?? []).map((source) => sourceNames[source] ?? source).join(', '),
  }
}

export function useAnalysisSearch() {
  const [search, setSearch] = useState(null)
  const receipt = search?.receipt

  useEffect(() => {
    if (!receipt) return
    const controller = new AbortController()
    let timer
    let failures = 0

    function update(changes) {
      if (!controller.signal.aborted) {
        setSearch((current) => current?.receipt === receipt ? { ...current, ...changes } : current)
      }
    }

    async function readStatus() {
      try {
        const response = await fetch(receipt.status_url, {
          headers: { Authorization: `Bearer ${receipt.analysis_token}` },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        })
        if (response.status === 404) {
          update({ message: '접수 정보가 만료되었습니다. 기획안을 다시 제출해주세요.' })
          return
        }
        if (!response.ok) throw new Error('Analysis status is unavailable')
        const result = await response.json()
        switch (result.status) {
          case 'queued':
            update({ message: '기획안을 접수했습니다. 유사 도서 탐색 대기 중입니다.' })
            break
          case 'running':
            update({ message: '기획안과 의미가 비슷한 도서를 찾고 있습니다.' })
            break
          case 'awaiting_selection':
            update({ books: result.candidates.books.map(toBook), message: '' })
            return
          case 'no_candidates':
            update({ message: '유사도 기준을 충족한 도서가 없습니다. 기획안을 수정해 다시 요청할 수 있습니다.' })
            return
          case 'failed':
            update({ message: result.error?.message || '유사 도서 탐색을 완료하지 못했습니다.' })
            return
          default:
            update({ message: '현재 작업에서 추천 후보를 확인할 수 없습니다.' })
            return
        }
        failures = 0
      } catch {
        if (controller.signal.aborted) return
        failures += 1
        if (failures === 3) {
          update({ message: '탐색 상태를 확인할 수 없습니다. 기획안으로 돌아가 다시 시도해주세요.' })
          return
        }
        update({ message: '연결이 지연되고 있습니다. 탐색 상태를 다시 확인합니다.' })
      }
      if (!controller.signal.aborted) timer = window.setTimeout(readStatus, 1500)
    }

    void readStatus()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [receipt])

  function startSearch(project, nextReceipt) {
    setSearch({ ...project, receipt: nextReceipt, books: [], message: '유사 도서 탐색 대기 중입니다.' })
  }

  return [search, startSearch]
}
