const severities = ['minor', 'moderate', 'severe'];
const knownType = value => typeof value === 'string' && value.trim() && value.trim().toLowerCase() !== 'unknown';
const usableType = value => knownType(value) && value.trim().split(/\s+/).length <= 3;

// Only replace missing labels; never rewrite scanner measurements or descriptions.
export function labelDefects(defects, assessments = [], supplied = false) {
  const byIndex = new Map();
  if (Array.isArray(assessments)) {
    for (const entry of assessments) {
      if (entry && Number.isInteger(entry.index)) byIndex.set(entry.index, entry);
    }
  }
  return defects.map((defect, index) => {
    const needsType = !knownType(defect.type);
    const needsSeverity = !severities.includes(defect.severity);
    if (!needsType && !needsSeverity) {
      return supplied ? { ...defect, assessedBy: 'scanner' } : defect;
    }
    const assessment = byIndex.get(index);
    return {
      ...defect,
      type: needsType ? (usableType(assessment?.type) ? assessment.type.trim() : 'Surface mark') : defect.type,
      severity: needsSeverity ? (severities.includes(assessment?.severity) ? assessment.severity : 'minor') : defect.severity,
      assessedBy: 'ai'
    };
  });
}
