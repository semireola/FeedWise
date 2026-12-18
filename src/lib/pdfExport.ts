import { jsPDF } from 'jspdf';
import {
  type FormulationResponse,
  type MarketCostSummary,
  type SupplementsProgramSnapshot,
  type VetMedicine,
} from '../types.ts';
import { formatNairaPdf } from './marketCost.ts';

export function downloadFormulaPdf(params: {
  title: string;
  animalName: string;
  purposeLabel: string;
  stageLabel: string;
  result: FormulationResponse;
  marketCost?: MarketCostSummary | null;
  supplementsProgram?: SupplementsProgramSnapshot | null;
  vetMedicines?: VetMedicine[];
  healthProgramConfirmedByVet?: boolean;
}) {
  const {
    title,
    animalName,
    purposeLabel,
    stageLabel,
    result,
    marketCost,
    supplementsProgram,
    vetMedicines,
    healthProgramConfirmedByVet,
  } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  let y = 48;
  const margin = 44;
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - margin * 2;

  const ensureSpace = (needed: number) => {
    if (y + needed > 780) {
      doc.addPage();
      y = 48;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(23, 36, 26);
  doc.text('FeedWise — Feed Formulation Sheet', margin, y);
  y += 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(82, 96, 84);
  doc.text(
    `${title}  |  ${animalName} · ${purposeLabel} · ${stageLabel}`,
    margin,
    y,
  );
  y += 18;

  const summaryParts = [`Batch: ${result.batchKg} kg`];
  if (result.estimatedDailyKg != null) {
    summaryParts.push(`Est. Daily Feed: ~${result.estimatedDailyKg} kg/day`);
  }
  if (result.estimatedDaysLast != null) {
    summaryParts.push(`Batch Duration: ~${result.estimatedDaysLast} days`);
  }
  if (marketCost) {
    summaryParts.push(`Est. Batch Cost: ${formatNairaPdf(marketCost.totalAvgCost)}`);
    summaryParts.push(`Cost/kg: ${formatNairaPdf(marketCost.costPerKgAvg)}`);
  }

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(31, 107, 59);
  const summaryWrapped = doc.splitTextToSize(summaryParts.join('   |   '), contentWidth);
  doc.text(summaryWrapped, margin, y);
  y += summaryWrapped.length * 15 + 4;

  if (result.feedRoleLabel) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(23, 78, 43);
    const wrappedRole = doc.splitTextToSize(`Feed Role: ${result.feedRoleLabel}`, contentWidth);
    doc.text(wrappedRole, margin, y);
    y += wrappedRole.length * 14 + 4;
  }

  if (result.roughageRecommendation) {
    const rr = result.roughageRecommendation;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(23, 78, 43);
    const roughText = `Daily Forage / Roughage: ${rr.dailyAmountPerAnimalLabel}${rr.dailyAmountHerdLabel ? ` | Herd: ${rr.dailyAmountHerdLabel}` : ''} | Suggested forages: ${rr.forageExamples}.`;
    const wrappedRough = doc.splitTextToSize(roughText, contentWidth);
    doc.text(wrappedRough, margin, y);
    y += wrappedRough.length * 14 + 4;
  }

  if (result.caPRatio != null) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(60, 72, 62);
    doc.text(`Calcium to Phosphorus Ratio (Ca:P): ${result.caPRatio.toFixed(2)} : 1`, margin, y);
    y += 14;
  }

  if (result.acidosisWarning) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(168, 52, 32);
    const wrappedAcid = doc.splitTextToSize(result.acidosisWarning, contentWidth);
    doc.text(wrappedAcid, margin, y);
    y += wrappedAcid.length * 12 + 6;
  }

  if (result.recommendedPelletSize) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(23, 78, 43);
    doc.text(`Recommended Pellet Size: ${result.recommendedPelletSize}`, margin, y);
    y += 18;
  }

  y += 6;

  // Ingredient Table Header
  doc.setDrawColor(210, 218, 204);
  doc.setFillColor(238, 241, 234);
  doc.rect(margin, y - 14, contentWidth, 22, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(23, 36, 26);
  doc.text('Ingredient', margin + 6, y);
  doc.text('% Mix', margin + 355, y, { align: 'right' });
  doc.text('Weight (kg)', margin + contentWidth - 6, y, { align: 'right' });
  y += 18;

  doc.setFont('helvetica', 'normal');
  for (const row of result.ingredients ?? []) {
    ensureSpace(20);
    doc.setTextColor(23, 36, 26);
    doc.text(row.name, margin + 6, y);
    doc.text(`${row.inclusionPct.toFixed(2)}%`, margin + 355, y, { align: 'right' });
    doc.text(`${row.weightKg.toFixed(2)} kg`, margin + contentWidth - 6, y, {
      align: 'right',
    });
    doc.setDrawColor(234, 237, 229);
    doc.line(margin, y + 5, margin + contentWidth, y + 5);
    y += 18;
  }

  // Total Row
  ensureSpace(26);
  doc.setFont('helvetica', 'bold');
  doc.text('Total Batch', margin + 6, y + 2);
  doc.text('100.00%', margin + 355, y + 2, { align: 'right' });
  doc.text(`${result.batchKg.toFixed(2)} kg`, margin + contentWidth - 6, y + 2, {
    align: 'right',
  });
  y += 28;

  // Market Price & Cost of Production Section
  if (marketCost) {
    ensureSpace(140);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(23, 36, 26);
    doc.text('Market Price & Cost of Production (Nigeria)', margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(60, 72, 62);
    const costMetaParts = [
      `Average Batch Cost: ${formatNairaPdf(marketCost.totalAvgCost)} (${formatNairaPdf(marketCost.costPerKgAvg)}/kg)`,
      `Best-Worst Range: ${formatNairaPdf(marketCost.totalBestCost)} - ${formatNairaPdf(marketCost.totalWorstCost)}`,
    ];
    if (marketCost.costPerAnimalPerDayAvg != null) {
      costMetaParts.push(
        `Cost / Animal / Day: ${formatNairaPdf(marketCost.costPerAnimalPerDayAvg, true)}`,
      );
    }
    doc.text(costMetaParts.join('  |  '), margin, y);
    y += 16;

    doc.setFillColor(238, 241, 234);
    doc.rect(margin, y - 12, contentWidth, 20, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(23, 36, 26);
    doc.text('Ingredient', margin + 6, y);
    doc.text('kg', margin + 215, y, { align: 'right' });
    doc.text('Avg / kg', margin + 315, y, { align: 'right' });
    doc.text('Sources', margin + 415, y, { align: 'right' });
    doc.text('Line Cost', margin + contentWidth - 6, y, { align: 'right' });
    y += 18;

    doc.setFont('helvetica', 'normal');
    for (const line of marketCost.lines) {
      ensureSpace(18);
      doc.setTextColor(23, 36, 26);
      const label = line.isCustomOverride
        ? `${line.ingredientName} (Custom)`
        : line.isEstimated
          ? `${line.ingredientName} (Est.)`
          : line.ingredientName;
      doc.text(label.slice(0, 34), margin + 6, y);
      doc.text(`${line.weightKg.toFixed(2)}`, margin + 215, y, { align: 'right' });
      doc.text(formatNairaPdf(line.avgPricePerKg), margin + 315, y, { align: 'right' });
      doc.text(line.sources.join(', ').slice(0, 22), margin + 415, y, { align: 'right' });
      doc.text(formatNairaPdf(line.avgCost), margin + contentWidth - 6, y, { align: 'right' });
      y += 16;
    }

    if (marketCost.commercialComparison) {
      ensureSpace(42);
      y += 6;
      const cc = marketCost.commercialComparison;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(31, 107, 59);
      const savingsTxt =
        cc.savingsPer25KgBag >= 0
          ? `Savings vs Afrimash Commercial Feed: ${formatNairaPdf(cc.savingsPer25KgBag)} saved per 25 kg bag (Commercial avg ${formatNairaPdf(cc.averagePerKg)}/kg; range ${formatNairaPdf(cc.cheapestPerKg)}-${formatNairaPdf(cc.mostExpensivePerKg)}/kg).`
          : `Afrimash Commercial Feed Avg: ${formatNairaPdf(cc.averagePerKg)}/kg (range ${formatNairaPdf(cc.cheapestPerKg)}-${formatNairaPdf(cc.mostExpensivePerKg)}/kg).`;
      const wrappedComm = doc.splitTextToSize(savingsTxt, contentWidth);
      doc.text(wrappedComm, margin, y);
      y += wrappedComm.length * 14 + 4;
    }

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(100, 110, 102);
    doc.text(
      `Prices last updated: ${
        marketCost.pricesLastUpdated
          ? new Date(marketCost.pricesLastUpdated).toLocaleDateString('en-NG')
          : 'Estimated'
      }. Market prices vary by location and date.`,
      margin,
      y,
    );
    y += 18;
  }

  // Supplements & Health Program Section
  if (supplementsProgram && supplementsProgram.includeSupplements && supplementsProgram.lines.length > 0) {
    ensureSpace(120);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(23, 36, 26);
    doc.text('Recommended Supplements', margin, y);
    y += 16;

    doc.setFontSize(9);
    doc.setFillColor(238, 241, 234);
    doc.rect(margin, y - 12, contentWidth, 18, 'F');
    doc.text('Supplement', margin + 6, y);
    doc.text('Dose', margin + 275, y, { align: 'right' });
    doc.text('Batch Amount', margin + 390, y, { align: 'right' });
    doc.text('Cost', margin + 455, y, { align: 'right' });
    doc.text('Status', margin + contentWidth - 6, y, { align: 'right' });
    y += 16;

    doc.setFont('helvetica', 'normal');
    for (const s of supplementsProgram.lines) {
      ensureSpace(18);
      doc.setTextColor(23, 36, 26);
      doc.text(s.name.slice(0, 38), margin + 6, y);
      const doseTxt =
        s.alreadyInBaseMix
          ? 'In base mix'
          : s.doseMg == null
            ? 'Per label'
            : s.doseBasis === 'per_head_per_day'
              ? `${(s.doseMg / 1000).toFixed(1)} g/hd/d`
              : `${Math.round(s.doseMg)} mg/kg`;
      const batchTxt =
        s.alreadyInBaseMix || s.doseMg == null
          ? '-'
          : s.doseBasis === 'per_head_per_day'
            ? `${Math.round(s.totalGramsForDays ?? 0)} g (${s.days ?? 30}d)`
            : `${s.gramsForBatch.toFixed(1)} g`;
      doc.text(doseTxt, margin + 275, y, { align: 'right' });
      doc.text(batchTxt, margin + 390, y, { align: 'right' });
      doc.text(s.costNgn > 0 ? formatNairaPdf(s.costNgn) : '-', margin + 455, y, { align: 'right' });
      doc.text(s.verified ? 'Verified' : 'Check label', margin + contentWidth - 6, y, { align: 'right' });
      y += 15;
    }
    y += 8;
  }

  if (vetMedicines && vetMedicines.length > 0) {
    ensureSpace(80);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(23, 36, 26);
    doc.text(
      `Health Program (Vet-Guided)${healthProgramConfirmedByVet ? ' - Confirmed by Veterinarian' : ''}`,
      margin,
      y,
    );
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(60, 72, 62);
    for (const vm of vetMedicines) {
      ensureSpace(24);
      const wdParts: string[] = [];
      if (vm.withdrawalDaysMeat != null) wdParts.push(`Meat WD: ${vm.withdrawalDaysMeat}d`);
      if (vm.withdrawalDaysMilkOrEggs != null) wdParts.push(`Milk/Eggs WD: ${vm.withdrawalDaysMilkOrEggs}d`);
      const doseTxt =
        vm.minMgPerKgBw != null ? `${vm.minMgPerKgBw} mg/kg BW` : 'Follow label / Consult vet';
      const line = `${vm.name}: ${doseTxt} (${vm.route})${wdParts.length ? ' | ' + wdParts.join(', ') : ''}`;
      const wrappedVm = doc.splitTextToSize(line, contentWidth);
      doc.text(wrappedVm, margin, y);
      y += wrappedVm.length * 12 + 3;
    }
    doc.setFont('helvetica', 'italic');
    const disc = doc.splitTextToSize(
      'Disclaimer: Doses are published reference values. Always confirm with a veterinarian and the product label. Do not give medicine to healthy animals without veterinary advice.',
      contentWidth,
    );
    ensureSpace(disc.length * 12 + 8);
    doc.text(disc, margin, y);
    y += disc.length * 12 + 10;
  }

  // Nutrient Analysis
  ensureSpace(120);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(23, 36, 26);
  doc.text('Nutrient Analysis vs Target', margin, y);
  y += 18;

  doc.setFontSize(10);
  doc.setFillColor(238, 241, 234);
  doc.rect(margin, y - 14, contentWidth, 20, 'F');
  doc.text('Nutrient', margin + 6, y);
  doc.text('Formulated', margin + 245, y, { align: 'right' });
  doc.text('Target', margin + 385, y, { align: 'right' });
  doc.text('Status', margin + contentWidth - 6, y, { align: 'right' });
  y += 18;

  doc.setFont('helvetica', 'normal');
  for (const n of result.nutrientAnalysis ?? []) {
    ensureSpace(18);
    const targetStr =
      n.min != null && n.max != null
        ? `${n.min}–${n.max} ${n.unit}`
        : n.min != null
          ? `>= ${n.min} ${n.unit}`
          : n.max != null
            ? `<= ${n.max} ${n.unit}`
            : 'Flexible';
    doc.setTextColor(23, 36, 26);
    doc.text(n.label, margin + 6, y);
    doc.text(`${n.actual} ${n.unit}`, margin + 245, y, { align: 'right' });
    doc.text(targetStr, margin + 385, y, { align: 'right' });
    if (n.status === 'met') doc.setTextColor(31, 107, 59);
    else doc.setTextColor(168, 52, 32);
    doc.text(n.status.toUpperCase(), margin + contentWidth - 6, y, { align: 'right' });
    y += 16;
  }

  // Mixing & Feeding Notes
  const allNotes = [
    ...(result.mixingNotes ?? []).map((t) => `Mixing: ${t}`),
    ...(result.feedingNotes ?? []).map((t) => `Feeding: ${t}`),
  ];
  if (allNotes.length > 0) {
    y += 16;
    ensureSpace(80);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(23, 36, 26);
    doc.text('Mixing & Feeding Notes', margin, y);
    y += 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(60, 72, 62);
    for (const note of allNotes) {
      const wrapped = doc.splitTextToSize(`• ${note}`, contentWidth);
      ensureSpace(wrapped.length * 14 + 6);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 14 + 4;
    }
  }

  const safeFile = title.replace(/[^a-z0-9-_]+/gi, '_').toLowerCase();
  doc.save(`feedwise_${safeFile || 'formula'}.pdf`);
}
