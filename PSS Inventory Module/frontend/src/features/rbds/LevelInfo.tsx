import { InfoTip } from '@/components/Tooltip'

/** The RBD level guide, shown in the shared anchored tooltip next to its info icon. */
export function LevelInfo() {
  return (
    <InfoTip
      placement="bottom"
      text={
        <div className="level-guide">
          <strong>RBD Level Guide</strong>
          <dl>
            <dt>0 – 50</dt><dd>Public classes (BO, FO, Extranet)</dd>
            <dt>51 – 85</dt><dd>Private for vendors (BO, EA)</dd>
            <dt>86 – 99</dt><dd>Private for company only (BO)</dd>
            <dt>100+</dt><dd>Private for specific users</dd>
          </dl>
          <div>RBD (GDS): Level 1 = first position, level 2 = second, etc.</div>
        </div>
      }
    />
  )
}
