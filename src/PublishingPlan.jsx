import { useRef, useState } from 'react'
import planImage from './assets/snowbook4.png'
import { readPdf } from './readPdf.js'
import './PublishingPlan.css'

const basicFields = [
  ['title', '도서명 (가제)', '예: 직장인을 위한 AI 업무 자동화'],
  ['category', '출판 분야', '예: IT · 컴퓨터'],
  ['target', '핵심 독자층', '예: AI 활용 경험이 없는 직장인'],
  ['purpose', '출판 목적', '예: 반복 업무를 자동화하도록 돕는다'],
]

const contentFields = [
  ['summary', '도서 내용 요약', '다루는 핵심 주제, 해결할 문제, 독자가 얻는 가치를 작성하세요.'],
  ['toc', '예상 목차', '장별 핵심 내용을 작성하세요.'],
  ['difference', '기획 차별점', '기존 책과 다르게 구성할 내용을 작성하세요.'],
]

const modes = [
  ['plan', '기획안 작성', '아직 책을 기획하고 있어요.'],
  ['manuscript', '원고 기반 분석', '작성한 원고가 있어요.'],
]

const samplePlan = {
  title: '직장인을 위한 생성형 AI 업무 자동화',
  category: 'IT · 컴퓨터',
  target: 'AI 활용 경험이 적은 20~40대 직장인',
  purpose: '반복적인 사무 업무를 AI로 자동화하도록 돕는다.',
  summary: '생성형 AI와 챗GPT를 처음 접하는 직장인을 대상으로 프롬프트 작성, 문서 요약, 이메일 작성, 엑셀 업무 자동화와 보고서 작성 등 실제 사무 업무에 적용할 수 있는 방법을 설명한다. 단계별 실습을 통해 업무 시간을 줄이고 결과물의 정확성을 검토하는 방법을 익히도록 구성한다.',
  toc: '1장 생성형 AI 기초\n2장 프롬프트 작성\n3장 문서 및 엑셀 자동화',
  difference: '직무별 실습과 결과 검증 중심',
}

const summaryMinimum = 100
const pdfLimit = 20 * 1024 * 1024

function PublishingPlan({ initialSample }) {
  const [draft, setDraft] = useState(initialSample ? samplePlan : {})
  const [mode, setMode] = useState('plan')
  const [manuscript, setManuscript] = useState('')
  const [manuscriptSummary, setManuscriptSummary] = useState('')
  const [excerpts, setExcerpts] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [pdfStatus, setPdfStatus] = useState('')
  const [pdfBusy, setPdfBusy] = useState(false)
  const [formMessage, setFormMessage] = useState('')
  const [receipt, setReceipt] = useState(null)
  const [requestBusy, setRequestBusy] = useState(false)
  const fileInput = useRef(null)
  const summaryLength = Array.from((draft.summary ?? '').trim()).length

  function clearReceipt() {
    setReceipt(null)
    setFormMessage('')
  }

  function updateDraft(event) {
    const { name, value } = event.currentTarget
    setDraft((current) => ({ ...current, [name]: value }))
    clearReceipt()
  }

  function loadSample() {
    setDraft(samplePlan)
    setMode('plan')
    setManuscript('')
    setManuscriptSummary('')
    setExcerpts('')
    setConfirmed(false)
    setPdfStatus('')
    clearReceipt()
  }

  async function importPdf(file) {
    if (!file || pdfBusy || requestBusy) return
    if (!file.name.toLowerCase().endsWith('.pdf') || file.size > pdfLimit) {
      setPdfStatus('20MB 이하 PDF 파일을 선택해주세요.')
      return
    }

    setPdfBusy(true)
    clearReceipt()
    setConfirmed(false)
    setPdfStatus('PDF 텍스트 추출 중…')
    try {
      const { text, pageCount } = await readPdf(file)
      if (!text) {
        setPdfStatus('텍스트를 찾을 수 없습니다. 스캔 PDF는 원고 내용을 직접 붙여넣어 주세요.')
        return
      }
      setManuscript(text)
      setPdfStatus(`${file.name} · 추출 완료 (${pageCount}페이지)`)
    } catch {
      setPdfStatus('PDF를 읽을 수 없습니다. 파일의 암호나 손상 여부를 확인해주세요.')
    } finally {
      setPdfBusy(false)
    }
  }

  function validateSubmission() {
    const missingField = basicFields.find(([name]) => !draft[name]?.trim())
    if (missingField) return [missingField[0], `${missingField[1]} 항목을 입력해주세요.`]
    if (mode === 'plan') {
      return summaryLength < summaryMinimum
        ? ['summary', `도서 내용 요약을 ${summaryMinimum}자 이상 작성해주세요.`]
        : null
    }
    if (!manuscript.trim()) return ['manuscript', '원고 내용을 입력해주세요.']
    if (!manuscriptSummary.trim()) return ['manuscript_summary', '서버에 전달할 원고 요약을 작성해주세요.']
    if (!confirmed) return ['confirmed', '서버에 전달할 내용을 확인해주세요.']
    return null
  }

  async function submitPlan(event) {
    event.preventDefault()
    if (pdfBusy || requestBusy || receipt) return
    const invalidField = validateSubmission()
    if (invalidField) {
      const [field, message] = invalidField
      setFormMessage(message)
      event.currentTarget.elements.namedItem(field)?.focus()
      return
    }

    const content = mode === 'plan'
      ? Object.fromEntries(contentFields.filter(([name]) => draft[name]?.trim()).map(([name]) => [name, draft[name].trim()]))
      : {
        manuscript_summary: manuscriptSummary.trim(),
        excerpts: excerpts.split(/\r?\n\s*\r?\n/).map((excerpt) => excerpt.trim()).filter(Boolean),
      }
    const basic = Object.fromEntries(basicFields.map(([name]) => [name, draft[name].trim()]))
    setRequestBusy(true)
    setFormMessage('기획안을 접수하고 있어요.')
    try {
      const response = await fetch('/api/v1/analyses/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...basic, input_mode: mode, ...content }),
        signal: AbortSignal.timeout(15000),
      })
      const result = await response.json()
      if (response.status === 202 && result.analysis_token && result.status_url) {
        setReceipt(result)
        setFormMessage('기획안을 접수했습니다. 유사 도서 탐색 대기 중입니다.')
      } else {
        const fieldMessage = Object.values(result.error?.fields ?? {})[0]
        setFormMessage(fieldMessage || result.error?.message || '기획안을 접수하지 못했습니다. 잠시 후 다시 시도해주세요.')
      }
    } catch {
      setFormMessage('접수 결과를 확인하지 못했습니다. 잠시 후 다시 시도해주세요.')
    } finally {
      setRequestBusy(false)
    }
  }

  async function refreshStatus() {
    setRequestBusy(true)
    try {
      const response = await fetch(receipt.status_url, {
        headers: { Authorization: `Bearer ${receipt.analysis_token}` },
        signal: AbortSignal.timeout(15000),
      })
      if (response.status === 404) {
        setReceipt(null)
        setFormMessage('접수 정보가 만료되었습니다. 기획안을 다시 제출해주세요.')
      } else if (response.ok && (await response.json()).status === 'queued') {
        setFormMessage('기획안을 접수했습니다. 유사 도서 탐색 대기 중입니다.')
      } else {
        setFormMessage('현재 접수 상태를 확인하지 못했습니다.')
      }
    } catch {
      setFormMessage('현재 접수 상태를 확인하지 못했습니다.')
    } finally {
      setRequestBusy(false)
    }
  }

  return (
    <main className="main publishing-plan">
      <header className="plan-topbar">
        <nav aria-label="주 메뉴">
          <a href="/">홈</a>
        </nav>
      </header>

      <div className="plan-content">
        <div className="plan-row plan-heading">
          <h1>내 책의 출판 기획안</h1>
          <button type="button" disabled={pdfBusy || requestBusy} onClick={loadSample}>예시 기획안 불러오기</button>
        </div>

        <section className="plan-card plan-row plan-banner" aria-labelledby="plan-banner-title">
          <div>
            <span className="plan-pill">STEP 01 / 03</span>
            <h2 id="plan-banner-title">어떤 책을 출간하고 싶으신가요?</h2>
            <p>기획안을 구체적으로 작성할수록 경쟁 도서 탐색의 기준이 명확해집니다.</p>
          </div>
          <img src={planImage} alt="" width="112" height="100" />
        </section>

        <form onSubmit={submitPlan} onInvalid={() => setFormMessage('필수 항목과 입력 조건을 확인해주세요.')}>
          <div className="plan-columns">
            <section className="plan-card" aria-labelledby="plan-basic-title">
              <h2 id="plan-basic-title">01 기본 정보</h2>
              {basicFields.map(([name, label, placeholder]) => (
                <label className="plan-field" key={name}>
                  <span>{label} <span className="plan-required" aria-hidden="true">*</span></span>
                  <input name={name} placeholder={placeholder} value={draft[name] ?? ''} onChange={updateDraft} disabled={requestBusy} required />
                </label>
              ))}
              <p className="plan-note">출간 예정인 책의 핵심 주제와 주요 내용을 요약하거나 원고를 입력해주세요. 입력한 내용을 바탕으로 유사 도서를 찾습니다.</p>
            </section>

            <section className="plan-card" aria-labelledby="plan-content-title">
              <h2 id="plan-content-title">02 콘텐츠 구성</h2>
              <div className="plan-modes" role="group" aria-label="콘텐츠 입력 방식">
                {modes.map(([value, title, description]) => (
                  <button key={value} type="button" aria-pressed={mode === value} disabled={pdfBusy || requestBusy} onClick={() => {
                    setMode(value)
                    setConfirmed(false)
                    clearReceipt()
                  }}>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </button>
                ))}
              </div>

              {mode === 'plan' ? contentFields.map(([name, label, placeholder]) => {
                const isSummary = name === 'summary'
                return (
                  <label className="plan-field" key={name}>
                    <span>{label} {isSummary
                      ? <span className="plan-required" aria-hidden="true">*</span>
                      : <small>(선택)</small>}
                    </span>
                    <textarea
                      name={name}
                      rows={isSummary ? 7 : 3}
                      required={isSummary}
                      minLength={isSummary ? summaryMinimum : undefined}
                      aria-describedby={isSummary ? 'plan-summary-length' : undefined}
                      placeholder={placeholder}
                      value={draft[name] ?? ''}
                      onChange={updateDraft}
                      disabled={requestBusy}
                    />
                    {isSummary && <small id="plan-summary-length">{summaryLength}자 / 최소 {summaryMinimum}자</small>}
                  </label>
                )
              }) : (
                <>
                  <div className="plan-upload" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
                    event.preventDefault()
                    void importPdf(event.dataTransfer.files[0])
                  }}>
                    <span className="plan-upload-icon" aria-hidden="true">↑</span>
                    <strong>PDF 원고 불러오기</strong>
                    <p>파일을 끌어 놓거나 선택하세요. (최대 20MB)</p>
                    <input ref={fileInput} type="file" accept=".pdf,application/pdf" hidden onChange={(event) => {
                      const file = event.currentTarget.files[0]
                      event.currentTarget.value = ''
                      void importPdf(file)
                    }} />
                    <button type="button" disabled={pdfBusy || requestBusy} onClick={() => fileInput.current.click()}>파일 선택</button>
                    <p role="status">{pdfStatus || '텍스트 기반 PDF 지원 · 원본은 서버로 전송하지 않습니다.'}</p>
                  </div>

                  <label className="plan-field">
                    <span>원고 내용 <span className="plan-required" aria-hidden="true">*</span></span>
                    <textarea
                      name="manuscript"
                      rows={12}
                      required
                      readOnly={pdfBusy || requestBusy}
                      aria-describedby="plan-manuscript-length"
                      placeholder="PDF에서 추출한 내용이 여기에 표시됩니다. 원고를 직접 붙여넣어도 됩니다."
                      value={manuscript}
                      onChange={(event) => {
                        setManuscript(event.target.value)
                        setConfirmed(false)
                        clearReceipt()
                      }}
                    />
                    <small id="plan-manuscript-length">{manuscript.length}자</small>
                  </label>
                  <label className="plan-field">
                    <span>서버에 전달할 원고 요약 <span className="plan-required" aria-hidden="true">*</span></span>
                    <textarea name="manuscript_summary" value={manuscriptSummary} rows={5} required disabled={requestBusy} onChange={(event) => {
                      setManuscriptSummary(event.target.value)
                      setConfirmed(false)
                      clearReceipt()
                    }} />
                  </label>
                  <label className="plan-field">
                    <span>전달할 발췌 <small>(선택)</small></span>
                    <textarea name="excerpts" value={excerpts} rows={4} disabled={requestBusy} placeholder="여러 발췌는 빈 줄로 구분해주세요." onChange={(event) => {
                      setExcerpts(event.target.value)
                      setConfirmed(false)
                      clearReceipt()
                    }} />
                  </label>
                  <label className="plan-confirmation">
                    <input name="confirmed" type="checkbox" required checked={confirmed} disabled={requestBusy} onChange={(event) => {
                      setConfirmed(event.target.checked)
                      clearReceipt()
                    }} />
                    <span>검토한 요약과 발췌를 분석에 사용하도록 동의합니다.</span>
                  </label>
                </>
              )}
            </section>
          </div>

          <div className="plan-card plan-row plan-footer">
            <div>
              <p>기본 정보 4개 필수 · 기획안 또는 원고 중 한 가지 방식 선택</p>
              {formMessage && <p className="plan-feedback" role="status">{formMessage}</p>}
            </div>
            {receipt ? (
              <button className="plan-primary" type="button" disabled={requestBusy} onClick={refreshStatus}>접수 상태 확인</button>
            ) : (
              <button className="plan-primary" type="submit" disabled={pdfBusy || requestBusy}>분석 요청하기 <span aria-hidden="true">→</span></button>
            )}
          </div>
        </form>
      </div>
    </main>
  )
}

export default PublishingPlan
