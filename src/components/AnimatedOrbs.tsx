export function AnimatedOrbs({ intensity = 'normal' }: { intensity?: 'subtle' | 'normal' }) {
  const opacity = intensity === 'subtle' ? '0.07' : '0.12'

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-0" aria-hidden>
      <div
        className="orb orb-1"
        style={{
          width: '900px',
          height: '900px',
          background: `rgba(83,116,95,${opacity})`,
          top: '-300px',
          left: '-200px',
        }}
      />
      <div
        className="orb orb-2"
        style={{
          width: '700px',
          height: '700px',
          background: `rgba(114,152,119,${parseFloat(opacity) * 0.7})`,
          bottom: '-200px',
          right: '-150px',
        }}
      />
      <div
        className="orb orb-3"
        style={{
          width: '500px',
          height: '500px',
          background: `rgba(83,116,95,${parseFloat(opacity) * 0.5})`,
          top: '40%',
          left: '55%',
        }}
      />
    </div>
  )
}
