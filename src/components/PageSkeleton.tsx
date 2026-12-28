// Shown at once while the next page's data loads, so a click never looks like nothing happened.
export default function PageSkeleton() {
  return (
    <div className="skel" role="status" aria-label="Loading">
      <div className="skel-bar skel-title" />
      <div className="skel-row">
        <div className="skel-bar skel-tile" /><div className="skel-bar skel-tile" /><div className="skel-bar skel-tile" /><div className="skel-bar skel-tile" />
      </div>
      <div className="skel-bar skel-card" />
      <div className="skel-bar skel-card" style={{ height: 160 }} />
    </div>
  );
}
