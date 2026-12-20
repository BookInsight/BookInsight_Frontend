import { useEffect, useState } from 'react'

const sourceNames = {
  NLK_HOLDINGS: '국립중앙도서관',
  NLK_ISBN: '국립중앙도서관 ISBN 서지',
  DATA4LIBRARY: '정보나루',
  KAKAO_BOOK: '카카오 책 검색',
}

const activeAnalysisKey = 'snowbook.activeAnalysis'

function resumeAnalysis() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(activeAnalysisKey))
    if (!stored) return null
    const { receipt, title } = stored
    if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(receipt?.analysis_id)
      || !/^[A-Za-z0-9_-]{43}$/.test(receipt.analysis_token)
      || !(Date.parse(receipt.expires_at) > Date.now())) {
      sessionStorage.removeItem(activeAnalysisKey)
      return null
    }
    return {
      title: typeof title === 'string' ? title : undefined,
      receipt: { ...receipt, status_url: `/api/v1/analyses/${receipt.analysis_id}/` },
      books: [],
      message: '접수한 분석을 다시 불러오고 있습니다.',
      reportMessage: '접수한 분석을 다시 불러오고 있습니다.',
    }
  } catch {
    return null
  }
}

function writeSession(receipt, title) {
  try {
    sessionStorage.setItem(activeAnalysisKey, JSON.stringify({
      receipt: {
        analysis_id: receipt.analysis_id,
        analysis_token: receipt.analysis_token,
        expires_at: receipt.expires_at,
      },
      title,
    }))
  } catch {
    // Keep the current analysis usable when browser session storage is unavailable.
  }
}

function removeSession(receipt) {
  try {
    const stored = JSON.parse(sessionStorage.getItem(activeAnalysisKey))
    if (stored?.receipt?.analysis_id === receipt.analysis_id) sessionStorage.removeItem(activeAnalysisKey)
  } catch {
    // The server remains the authority for expiration.
  }
}

function toBook(book) {
  return {
    isbn: book.isbn13,
    title: book.title,
    publisher: book.publisher,
    category: book.subject,
    year: book.publication_year,
    cover: book.cover_url,
    description: book.description?.trim(),
    sources: (book.sources ?? []).map((source) => sourceNames[source] ?? source).join(', '),
  }
}

export function useAnalysisSearch() {
  const [search, setSearch] = useState(resumeAnalysis)
  const [statusAttempt, setStatusAttempt] = useState(0)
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

    function updateMessage(message, canRetryStatus = false) {
      update({ message, reportMessage: message, canRetryStatus })
    }

    async function readStatus() {
      try {
        const response = await fetch(receipt.status_url, {
          headers: { Authorization: `Bearer ${receipt.analysis_token}` },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        })
        if (response.status === 404) {
          if (!controller.signal.aborted) removeSession(receipt)
          const message = '접수 정보가 만료되었습니다. 기획안을 다시 제출해주세요.'
          update({ message, reportMessage: message, canRetryStatus: false })
          return
        }
        if (!response.ok) throw new Error('Analysis status is unavailable')
        const result = await response.json()
        const selectedIsbns = result.selected_isbns ?? []
        const books = result.candidates?.books?.map(toBook) ?? []
        const selection = { books, selectedIsbns, reportRequested: true, message: '', canRetryStatus: false }
        switch (result.status) {
          case 'queued':
            updateMessage('기획안을 접수했습니다. 유사 도서 탐색 대기 중입니다.')
            break
          case 'running':
            updateMessage('기획안과 의미가 비슷한 도서를 찾고 있습니다.')
            break
          case 'awaiting_selection':
            update({
              books,
              message: '',
              reportMessage: '유사 도서 탐색 화면에서 비교할 도서를 선택해주세요.',
              canRetryStatus: false,
            })
            return
          case 'analysis_queued':
          case 'analyzing':
            update({ ...selection, reportMessage: '선택한 도서의 대출·가격 자료와 비교 근거를 확인하고 있습니다.' })
            break
          case 'completed':
            update({ ...selection, report: result.report?.data, reportMessage: result.report?.data ? '' : '보고서를 확인할 수 없습니다.' })
            return
          case 'no_candidates':
            updateMessage('검색 조건에 맞는 도서가 없습니다. 기획안을 수정해 다시 요청할 수 있습니다.')
            return
          case 'failed':
            if (selectedIsbns.length) {
              update({ ...selection, reportMessage: result.error?.message || '출간 검토 보고서를 만들지 못했습니다.' })
            } else {
              updateMessage(result.error?.message || '유사 도서 탐색을 완료하지 못했습니다.')
            }
            return
          default:
            updateMessage('현재 작업에서 추천 후보를 확인할 수 없습니다.')
            return
        }
        failures = 0
      } catch {
        if (controller.signal.aborted) return
        failures += 1
        if (failures === 3) {
          updateMessage('연결이 지연되고 있습니다. 접수한 분석의 상태를 다시 확인할 수 있습니다.', true)
          return
        }
        updateMessage('연결이 지연되고 있습니다. 상태를 다시 확인합니다.')
      }
      if (!controller.signal.aborted) timer = window.setTimeout(readStatus, 1500)
    }

    void readStatus()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [receipt, statusAttempt])

  function startSearch(project, nextReceipt) {
    writeSession(nextReceipt, project.title)
    setSearch({ ...project, receipt: nextReceipt, books: [], message: '유사 도서 탐색 대기 중입니다.' })
  }

  function retryStatus() {
    const message = '분석 상태를 다시 확인하고 있습니다.'
    setSearch((current) => current?.canRetryStatus
      ? { ...current, canRetryStatus: false, message, reportMessage: message }
      : current)
    setStatusAttempt((attempt) => attempt + 1)
  }

  async function confirmSelection(isbns) {
    const response = await fetch(receipt.status_url + 'selection/', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${receipt.analysis_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ selected_isbns: isbns }),
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) {
      const result = await response.json().catch(() => null)
      throw new Error(result?.error?.fields?.selected_isbns || result?.error?.message || '보고서 요청을 접수하지 못했습니다.')
    }
    setSearch((current) => current?.receipt === receipt
      ? { ...current, reportRequested: true, selectedIsbns: isbns, reportMessage: '출간 검토 보고서를 준비하고 있습니다.' }
      : current)
    setStatusAttempt((attempt) => attempt + 1)
  }

  return [search, startSearch, confirmSelection, retryStatus]
}
