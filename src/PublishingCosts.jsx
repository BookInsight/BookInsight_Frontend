import { useState } from 'react'
import './PublishingCosts.css'

const example = {
  copies: '500',
  printPerCopy: '3000',
  editing: '800000',
  design: '500000',
  other: '200000',
  listPrice: '18000',
  settlementRate: '65',
}

const productionFields = [
  { name: 'copies', label: '인쇄 부수', unit: '부', min: 1, max: 1_000_000 },
  { name: 'printPerCopy', label: '권당 인쇄·제본비', unit: '원', min: 0, max: 10_000_000 },
]
const fixedFields = [
  { name: 'editing', label: '편집·교정비', unit: '원', min: 0, max: 1_000_000_000 },
  { name: 'design', label: '표지·내지 디자인비', unit: '원', min: 0, max: 1_000_000_000 },
  { name: 'other', label: '홍보·기타 비용', unit: '원', min: 0, max: 1_000_000_000 },
]
const salesFields = [
  { name: 'listPrice', label: '도서 정가', unit: '원', min: 0, max: 10_000_000 },
  { name: 'settlementRate', label: '정산율', unit: '%', min: 0, max: 100 },
]
const formatter = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
const format = (value, unit) => value == null ? '—' : `${formatter.format(value)}${unit}`

function readValue(value, min, max) {
  const number = Number(value)
  return value !== '' && Number.isInteger(number) && number >= min && number <= max ? number : null
}

function CostFields({ title, note, fields, values, onChange }) {
  return (
    <fieldset className="cost-fields">
      <legend>{title}</legend>
      {note && <p>{note}</p>}
      <div className="cost-field-grid">
        {fields.map(({ name, label, unit, min, max }) => {
          const invalid = readValue(values[name], min, max) == null
          return (
            <label className="cost-field" key={name}>
              <span>{label}</span>
              <span className="cost-input">
                <input type="number" name={name} value={values[name]} min={min} max={max} step="1"
                  inputMode="numeric" aria-invalid={invalid || undefined}
                  aria-describedby={`cost-unit-${name}${invalid ? ` cost-error-${name}` : ''}`}
                  onChange={(event) => onChange(name, event.target.value)} />
                <span id={`cost-unit-${name}`}>{unit}</span>
              </span>
              {invalid && <small id={`cost-error-${name}`}>{format(min, unit)}부터 {format(max, unit)}까지 입력해주세요.</small>}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export default function PublishingCosts() {
  const [values, setValues] = useState(example)
  const amounts = Object.fromEntries([...productionFields, ...fixedFields, ...salesFields].map(({ name, min, max }) =>
    [name, readValue(values[name], min, max)]))
  const { copies, printPerCopy, editing, design, other, listPrice, settlementRate } = amounts
  const printing = copies == null || printPerCopy == null ? null : copies * printPerCopy
  const fixed = [editing, design, other].every((value) => value != null) ? editing + design + other : null
  const total = fixed == null || printing == null ? null : fixed + printing
  const perCopy = total == null ? null : total / copies
  const revenuePerCopy = listPrice == null || settlementRate == null ? null : listPrice * settlementRate
  const breakEven = total == null || revenuePerCopy == null ? null
    : total === 0 ? 0 : revenuePerCopy > 0 ? Math.ceil(total * 100 / revenuePerCopy) : null
  const profit = total == null || revenuePerCopy == null ? null : copies * revenuePerCopy / 100 - total
  const breakdown = [
    { label: '인쇄·제본', value: printing, color: '#3455db' },
    { label: '편집·교정', value: editing, color: '#15857a' },
    { label: '표지·내지 디자인', value: design, color: '#8b70cb' },
    { label: '홍보·기타', value: other, color: '#e39b53' },
  ]

  function updateValue(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
  }

  return (
    <main className="main publishing-plan publishing-costs">
      <div className="plan-content">
        <header className="plan-heading cost-heading">
          <div>
            <h1>출판 비용 시뮬레이션</h1>
            <p>인쇄 부수와 제작비를 바꾸면서 총비용과 손익분기점을 확인해 보세요.</p>
          </div>
          <button type="button" onClick={() => setValues(example)}>예시 값으로 초기화</button>
        </header>
        <div className="cost-layout">
          <div className="cost-inputs">
            <CostFields title="제작 조건" fields={productionFields} values={values} onChange={updateValue} />
            <CostFields title="고정 비용" note="인쇄 부수와 관계없이 한 번 들어가는 비용이에요."
              fields={fixedFields} values={values} onChange={updateValue} />
            <CostFields title="판매 조건" note="정산율은 정가에서 실제로 받는 금액의 비율이에요."
              fields={salesFields} values={values} onChange={updateValue} />
            <p className="cost-input-note">초기 입력값은 계산 예시입니다. 받은 견적과 예상 정산율로 바꿔보세요.</p>
          </div>
          <div className="cost-results">
            <section className="cost-total" aria-labelledby="cost-total-heading">
              <h2 id="cost-total-heading">예상 총비용</h2>
              <p className="cost-total-value" aria-live="polite">{format(total, '원')}</p>
              <dl>
                <div><dt>인쇄 부수</dt><dd>{format(copies, '부')}</dd></div>
                <div><dt>권당 제작비</dt><dd>{format(perCopy, '원')}</dd></div>
              </dl>
            </section>
            <section className="plan-card cost-result-card" aria-labelledby="cost-breakdown-heading">
              <h2 id="cost-breakdown-heading">비용 구성</h2>
              {total > 0 && (
                <div className="cost-bar" aria-hidden="true">
                  {breakdown.filter(({ value }) => value > 0).map(({ label, value, color }) => (
                    <span key={label} style={{ backgroundColor: color, flexGrow: value / total }} />
                  ))}
                </div>
              )}
              <dl className="cost-breakdown">
                {breakdown.map(({ label, value, color }) => (
                  <div key={label}>
                    <dt><span aria-hidden="true" style={{ backgroundColor: color }} />{label}</dt>
                    <dd>{format(value, '원')}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="plan-card cost-result-card" aria-labelledby="cost-sales-heading">
              <h2 id="cost-sales-heading">판매 손익</h2>
              <dl className="cost-sales">
                <div><dt>손익분기 판매량</dt><dd>{format(breakEven, '부')}</dd></div>
                <div><dt>완판 시 예상 손익</dt><dd>{format(profit, '원')}</dd></div>
              </dl>
              {breakEven > copies && <p>현재 인쇄 부수를 모두 팔아도 입력한 비용을 회수할 수 없어요.</p>}
              {total > 0 && revenuePerCopy === 0 && <p>판매 수입이 0원이어서 손익분기점을 계산할 수 없어요.</p>}
            </section>
          </div>
        </div>
      </div>
    </main>
  )
}
