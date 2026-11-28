export interface AttendanceSummary {
  attended: number;
  total: number;
  percentage: number;
  status: 'empty' | 'on_track' | 'below_threshold';
  classesNeededFor75: number;
  safeToSkip: number;
  summaryText: string;
}

export function calculateAttendanceSummary(attended: number, total: number): AttendanceSummary {
  const safeAttended = Math.max(0, Math.floor(attended));
  const safeTotal = Math.max(safeAttended, Math.floor(total));

  if (safeTotal === 0) {
    return {
      attended: 0,
      total: 0,
      percentage: 0,
      status: 'empty',
      classesNeededFor75: 0,
      safeToSkip: 0,
      summaryText: 'No classes logged yet.',
    };
  }

  const ratio = safeAttended / safeTotal;
  const percentage = Math.round(ratio * 100);

  if (ratio < 0.75) {
    // Solve (attended + x) / (total + x) >= 0.75  =>  0.25x >= 0.75*total - attended
    const rawNeeded = (0.75 * safeTotal - safeAttended) / 0.25;
    const classesNeededFor75 = Math.max(1, Math.ceil(rawNeeded - 1e-9));
    return {
      attended: safeAttended,
      total: safeTotal,
      percentage,
      status: 'below_threshold',
      classesNeededFor75,
      safeToSkip: 0,
      summaryText: `Attend the next ${classesNeededFor75} consecutive class${classesNeededFor75 === 1 ? '' : 'es'} to reach 75%.`,
    };
  }

  // Solve attended / (total + y) >= 0.75  =>  y <= (attended - 0.75*total) / 0.75
  const rawSkip = (safeAttended - 0.75 * safeTotal) / 0.75;
  const safeToSkip = Math.max(0, Math.floor(rawSkip + 1e-9));

  return {
    attended: safeAttended,
    total: safeTotal,
    percentage,
    status: 'on_track',
    classesNeededFor75: 0,
    safeToSkip,
    summaryText:
      safeToSkip > 0
        ? `On track above 75% with a ${safeToSkip}-class buffer.`
        : 'Right at the 75% threshold — attend your next class to build a buffer.',
  };
}
