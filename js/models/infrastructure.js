DCF.define({
  id: 'infrastructure', name: 'Infrastructure & operators',
  members: { NAS: 'EU2', SATS: 'EU66', SCATC: 'EU37', TEL: 'EU87' },
  fadeYears: 7, stableGrowth: .02, funding: 'industry',
  outlook({ margin }) {
    // Avoid treating a low return on assets in construction as the cost of all new capacity.
    return { exitMargin: margin }
  },
  explanation: 'Additional capacity uses the regional business line’s sales per unit of invested capital. The company retains its reported operating margin.',
  watch: 'Reconcile leases, financing commitments, project-level debt and the operating cash flows available to the parent.'
})
