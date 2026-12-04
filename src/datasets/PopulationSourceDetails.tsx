import { populationSource as source } from './population';

export function PopulationSourceDetails() {
  return <>
    <dl className="data-facts">
      <div><dt>Dataset</dt><dd>{source.title}</dd></div>
      <div><dt>Provider</dt><dd>{source.provider}</dd></div>
      <div><dt>Edition</dt><dd>{source.edition}</dd></div>
      <div><dt>Processed by</dt><dd>{source.processor}</dd></div>
    </dl>
    <p className="control-hint">
      Total population of countries and areas, estimated on 1 July. K, M and B mean thousands, millions and billions
      of people. Interpolation between annual estimates is not a new observation.
    </p>
    <p className="control-hint">
      Credit the UN dataset and Our World in Data processing, link the sources and license, and describe adaptations.
      Worldframe reshaped the series and excluded aggregates.
    </p>
    <div>
      <a className="source-link" href={source.url} target="_blank" rel="noreferrer">View source</a>{' · '}
      <a className="source-link" href={source.providerUrl} target="_blank" rel="noreferrer">UN downloads</a>{' · '}
      <a className="source-link" href={source.methodologyUrl} target="_blank" rel="noreferrer">Methodology</a>{' · '}
      <a className="source-link" href={source.licenseUrl} target="_blank" rel="noreferrer">{source.license}</a>{' · '}
      <a className="source-link" href={source.processorLicenseUrl} target="_blank" rel="noreferrer">OWID reuse terms</a>
    </div>
  </>;
}
