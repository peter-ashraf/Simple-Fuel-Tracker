import { useFuel } from '../hooks/useFuelContext';
import { Card, MetricCard, PageWrapper, cn } from './ui';
import AIInsightsModal from './AIInsightsModal';
import { calculateAverageDailyDistance, calculateTripMetrics } from '../utils/calculations';
import { format } from 'date-fns';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Trophy, 
  Warning, 
  Circle, 
  TrendUp, 
  Wallet, 
  CaretLeft, 
  CaretRight, 
  CalendarBlank, 
  Pulse, 
  Gauge, 
  CurrencyDollar, 
  CaretDown,
  Sparkle,
} from '@phosphor-icons/react';
import { useCallback, useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatEfficiency2Dec } from '../utils/formatting';
import { calculateEfficiencyThresholds } from '../utils/efficiencyThresholds';
import { useUIStyle } from '../hooks/useUIStyle';
import { useTranslation } from 'react-i18next';
import chartjsPluginAnnotation from 'chartjs-plugin-annotation';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler, chartjsPluginAnnotation);

const MotionDiv = motion.div;
const DATA_HEALTH_DISMISSED_KEY = 'fueltracker-data-health-dismissed-v1';

const normalizeDataHealthNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const numberValue = Number(value);
  return Number.isNaN(numberValue) ? null : numberValue;
};

const getMaintenanceDate = (entry) =>
  entry.date ||
  (entry.timestamp ? String(entry.timestamp).slice(0, 10) : null) ||
  (entry.createdAt ? String(entry.createdAt).slice(0, 10) : null) ||
  (entry.created_at ? String(entry.created_at).slice(0, 10) : null) ||
  'No date';

const parseMaintenanceDescription = (description) => {
  if (!description || typeof description !== 'string') return {};
  try {
    const parsed = JSON.parse(description);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return { notes: description };
  }
};

const getMaintenanceInterval = (entry) => {
  const description = parseMaintenanceDescription(entry.description);
  return normalizeDataHealthNumber(
    entry.distance ??
    entry.intervalKm ??
    description.distance,
  );
};

const getMaintenanceOdometer = (entry) =>
  normalizeDataHealthNumber(entry.odometer ?? entry.performedAtODO);

const getMaintenanceNextDue = (entry) =>
  normalizeDataHealthNumber(
    entry.nextDueOdometer ??
    entry.next_due_odometer ??
    entry.nextDueODO,
  );

const getMaintenanceHealthLabel = (entry) => {
  const date = getMaintenanceDate(entry);
  const odometer = getMaintenanceOdometer(entry);
  const type = entry.subcategoryNameSnapshot || entry.subcategory_name_snapshot || entry.type || 'Unknown service';
  return `${type} - ${date} - ${odometer === null ? 'No odometer' : `${odometer.toLocaleString()} km`}`;
};

const getMaintenanceBusinessKey = (entry) => [
  entry.type || entry.subcategoryTypeKey || entry.subcategory_type_key || '',
  getMaintenanceDate(entry),
  getMaintenanceOdometer(entry) ?? '',
  getMaintenanceNextDue(entry) ?? '',
].join('|');

const createFillupHealthDetail = (fill) => ({
  label: `${format(new Date(fill.timestamp), 'yyyy-MM-dd')} - ${Number(fill.odometer || 0).toLocaleString()} km`,
  actionType: 'fillup',
});

const createMaintenanceHealthDetail = (entry) => ({
  label: getMaintenanceHealthLabel(entry),
  actionType: 'maintenance',
  id: entry.id,
});

const getHealthDetailLabel = (detail) =>
  typeof detail === 'string' ? detail : detail?.label || '';

const createDataHealthIssueKey = (vehicleId, issue) =>
  [
    vehicleId || 'unknown-vehicle',
    issue.id,
    ...(issue.details || []).map(getHealthDetailLabel),
  ].join('|');

const getTaxonomyRecordLabel = (record) => {
  const kind = record.entityType === 'maintenance_systems' ? 'System' : 'Category';
  const name = record.name || record.type_key || record.stable_key || 'Unnamed';
  return `${kind}: ${name}`;
};

export default function Analytics() {
  const {
    activeVehicleFillUps,
    activeVehicle,
    maintenanceEntries,
    categories,
    maintenanceSystems,
  } = useFuel();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { isLiquid } = useUIStyle();
  const isRtl = i18n.language.startsWith('ar');
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [activeGraphIndex, setActiveGraphIndex] = useState(0);
  const graphDropdownRef = useRef(null);
  const [isGraphDropdownOpen, setIsGraphDropdownOpen] = useState(false);
  const [expandedHealthIssueIds, setExpandedHealthIssueIds] = useState([]);
  const [taxonomyHealth, setTaxonomyHealth] = useState({
    status: 'idle',
    diff: null,
    error: '',
  });
  const [dismissedHealthWarnings, setDismissedHealthWarnings] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(DATA_HEALTH_DISMISSED_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const taxonomyHealthSignature = useMemo(() => JSON.stringify({
    vehicleId: activeVehicle?.id || null,
    systems: (maintenanceSystems || []).map((system) => ({
      id: system.id,
      stableKey: system.stableKey || system.stable_key,
      name: system.name,
      categories: system.categories || [],
      deletedAt: system.deletedAt || system.deleted_at || null,
    })),
    categories: (categories || []).map((category) => ({
      id: category.id,
      stableKey: category.stableKey || category.stable_key,
      typeKey: category.typeKey || category.type_key,
      name: category.name,
      distance: category.defaultDistance || category.default_distance,
      safety: category.defaultSafetyMarginKm || category.default_safety,
      deletedAt: category.deletedAt || category.deleted_at || null,
    })),
  }), [activeVehicle?.id, maintenanceSystems, categories]);

  const formatMonthLabel = useCallback((dateStr) => {
    const d = new Date(dateStr + '-01');
    const monthName = t(format(d, 'MMMM'));
    const year = format(d, 'yyyy');
    return `${monthName} ${year}`;
  }, [t]);

  const monthlyGroups = useMemo(() => {
    const groups = {};
    activeVehicleFillUps.forEach((fill, index) => {
      const date = new Date(fill.timestamp);
      const key = format(date, 'yyyy-MM');
      if (!groups[key]) groups[key] = { key, fills: [], totalCost: 0, totalLiters: 0, distance: 0 };
      groups[key].fills.push({ fill, index });
      groups[key].totalCost += fill.liters * (fill.pricePerLiter || 0);
      groups[key].totalLiters += fill.liters;
      if (index > 0) {
        const prevFill = activeVehicleFillUps[index - 1];
        if (prevFill.vehicleId === fill.vehicleId) groups[key].distance += (fill.odometer - prevFill.odometer);
      }
    });
    return Object.values(groups).sort((a, b) => b.key.localeCompare(a.key));
  }, [activeVehicleFillUps]);

  const yearsWithMonths = useMemo(() => {
    const years = {};
    monthlyGroups.forEach(group => {
      const year = group.key.split('-')[0];
      if (!years[year]) years[year] = [];
      years[year].push(group);
    });
    return Object.entries(years).sort((a, b) => b[0].localeCompare(a[0]));
  }, [monthlyGroups]);

  const selectedData = useMemo(() => {
    if (monthlyGroups.length === 0) return null;
    const group = monthlyGroups.find(g => g.key === selectedMonth) || monthlyGroups[0];
    if (!group) return null;
    const avgEff = group.distance > 0 && group.totalLiters > 0 ? group.distance / group.totalLiters : 0;
    const costPerKm = group.distance > 0 ? group.totalCost / group.distance : 0;
    return { ...group, avgEff, costPerKm, monthLabel: formatMonthLabel(group.key) };
  }, [monthlyGroups, selectedMonth, formatMonthLabel]);

  const [isMonthDropdownOpen, setIsMonthDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) setIsMonthDropdownOpen(false);
      if (graphDropdownRef.current && !graphDropdownRef.current.contains(event.target)) setIsGraphDropdownOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadTaxonomyHealth = async () => {
      setTaxonomyHealth({ status: 'checking', diff: null, error: '' });

      try {
        const [{ authService }, { cloudSyncService }] = await Promise.all([
          import('../services/authService'),
          import('../services/cloudSyncService'),
        ]);
        const session = await authService.getSession();
        const user = session?.user;

        if (!user?.id) {
          if (!cancelled) setTaxonomyHealth({ status: 'idle', diff: null, error: '' });
          return;
        }

        const diff = await cloudSyncService.getMaintenanceTaxonomyDiff(user.id);
        if (!cancelled) setTaxonomyHealth({ status: 'ready', diff, error: '' });
      } catch (error) {
        if (!cancelled) {
          setTaxonomyHealth({
            status: 'error',
            diff: null,
            error: error?.message || 'Unable to check cloud maintenance setup.',
          });
        }
      }
    };

    loadTaxonomyHealth();

    return () => {
      cancelled = true;
    };
  }, [taxonomyHealthSignature]);

  if (activeVehicleFillUps.length < 2) {
    return <PageWrapper className="py-20 text-center"><p className="text-slate-500 font-medium">{t('untracked')}</p></PageWrapper>;
  }

  const tripData = activeVehicleFillUps.map((fill, index) => ({
    date: format(new Date(fill.timestamp), 'MMM d'),
    ...calculateTripMetrics(activeVehicleFillUps, index)
  })).slice(1);

  const sortedByEfficiency = [...tripData].sort((a,b) => b.kmPerLiter - a.kmPerLiter);
  const bestTrip = sortedByEfficiency[0];
  const worstTrip = sortedByEfficiency[sortedByEfficiency.length - 1];
  const efficiencyThresholds = calculateEfficiencyThresholds(activeVehicleFillUps);
  const predictiveDailyDistance = calculateAverageDailyDistance(activeVehicleFillUps);
  const dataHealth = (() => {
    const sortedByDate = [...activeVehicleFillUps].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    const activeMaintenance = (maintenanceEntries || []).filter((entry) => !entry.pendingDelete);
    const visibleMaintenance = activeMaintenance.filter((entry) => !entry.deletedAt && !entry.deleted_at);
    const issues = [];
    const dateCounts = sortedByDate.reduce((counts, fill) => {
      const dateKey = format(new Date(fill.timestamp), 'yyyy-MM-dd');
      counts[dateKey] = (counts[dateKey] || 0) + 1;
      return counts;
    }, {});
    const duplicateDateCount = Object.values(dateCounts).filter((count) => count > 1).length;
    const missingPriceCount = sortedByDate.filter((fill) => !Number(fill.pricePerLiter)).length;
    const invalidVolumeCount = sortedByDate.filter((fill) => Number(fill.liters) <= 0).length;
    const odometerReversalCount = sortedByDate.filter((fill, index) => index > 0 && Number(fill.odometer) < Number(sortedByDate[index - 1].odometer)).length;
    const suspiciousEfficiencyCount = tripData.filter((trip) => trip.kmPerLiter > 0 && (trip.kmPerLiter < 4 || trip.kmPerLiter > 30)).length;
    const partialFillCount = sortedByDate.filter((fill) => fill.isPartial || fill.partialFill).length;
    const categoryIds = new Set((categories || []).map((category) => category.id));
    const categoryStableKeys = new Set((categories || []).map((category) => category.stableKey || category.stable_key).filter(Boolean));
    const categoryTypeKeys = new Set((categories || []).flatMap((category) => [category.typeKey, category.type_key, category.id]).filter(Boolean));
    const systemIds = new Set((maintenanceSystems || []).map((system) => system.id));
    const systemStableKeys = new Set((maintenanceSystems || []).map((system) => system.stableKey || system.stable_key || system.id).filter(Boolean));
    const maintenanceDuplicateGroups = visibleMaintenance.reduce((groups, entry) => {
      const key = getMaintenanceBusinessKey(entry);
      if (!groups[key]) groups[key] = [];
      groups[key].push(entry);
      return groups;
    }, {});
    const duplicateMaintenanceGroups = Object.values(maintenanceDuplicateGroups).filter((group) => group.length > 1);
    const hollowMaintenance = visibleMaintenance.filter((entry) => {
      const hasType = Boolean(entry.type || entry.subcategoryTypeKey || entry.subcategory_type_key);
      const hasDate = getMaintenanceDate(entry) !== 'No date';
      return hasType &&
        hasDate &&
        getMaintenanceOdometer(entry) === null &&
        getMaintenanceInterval(entry) === null &&
        getMaintenanceNextDue(entry) === null &&
        !entry.cost &&
        !entry.notes &&
        !entry.description;
    });
    const missingMaintenanceOdometer = visibleMaintenance.filter((entry) => getMaintenanceOdometer(entry) === null);
    const missingMaintenanceKeyFields = visibleMaintenance.filter((entry) => !entry.stableKey && !entry.stable_key);
    const visibleTombstones = activeMaintenance.filter((entry) => entry.deletedAt || entry.deleted_at || entry.lastAction === 'DELETE');
    const missingMaintenanceMapping = visibleMaintenance.filter((entry) => {
      const categoryMatches =
        categoryIds.has(entry.type) ||
        categoryTypeKeys.has(entry.type) ||
        categoryStableKeys.has(entry.subcategoryStableKey || entry.subcategory_stable_key);
      const systemStableKey = entry.systemStableKey || entry.system_stable_key;
      const systemMatches =
        !systemStableKey ||
        systemIds.has(systemStableKey) ||
        systemStableKeys.has(systemStableKey);
      return !categoryMatches || !systemMatches;
    });
    const findCategoryForEntry = (entry) => (categories || []).find((category) =>
      category.id === entry.type ||
      category.typeKey === entry.type ||
      category.type_key === entry.type ||
      category.stableKey === entry.subcategoryStableKey ||
      category.stable_key === entry.subcategory_stable_key
    );
    const maintenanceMissingCloudMapping = visibleMaintenance.filter((entry) => {
      const category = findCategoryForEntry(entry);
      if (!category) return false;
      const system = (maintenanceSystems || []).find((candidate) => (candidate.categories || []).includes(category.id));
      const isCustomCategory =
        category.isDefault === false ||
        category.is_default === false ||
        Boolean((category.stableKey || category.stable_key) && (category.stableKey || category.stable_key) !== category.id);
      const isCustomSystem =
        system?.isDefault === false ||
        system?.is_default === false ||
        Boolean(system && (system.stableKey || system.stable_key) && (system.stableKey || system.stable_key) !== system.id);
      const missingSubcategoryMapping = !entry.subcategoryStableKey && !entry.subcategory_stable_key;
      const missingSystemMapping = !entry.systemStableKey && !entry.system_stable_key;
      return (isCustomCategory || isCustomSystem) && (missingSubcategoryMapping || missingSystemMapping);
    });
    const taxonomyDiff = taxonomyHealth.status === 'ready' ? taxonomyHealth.diff : null;
    const localOnlyTaxonomy = (taxonomyDiff?.localOnly || []).filter((record) => !record.deleted_at);
    const cloudOnlyTaxonomy = (taxonomyDiff?.cloudOnly || []).filter((record) => !record.deleted_at);
    const changedTaxonomy = taxonomyDiff?.bothChanged || [];
    const localOnlySystems = localOnlyTaxonomy.filter((record) => record.entityType === 'maintenance_systems');
    const localOnlyCategories = localOnlyTaxonomy.filter((record) => record.entityType === 'maintenance_subcategories');

    if (duplicateDateCount > 0) {
      issues.push({
        id: "duplicate-dates",
        title: `${duplicateDateCount} date${duplicateDateCount === 1 ? '' : 's'} have multiple fill-ups`,
        details: Object.entries(dateCounts)
          .filter(([, count]) => count > 1)
          .map(([date, count]) => ({
            label: `${date}: ${count} fill-ups`,
            actionType: 'fillup',
          })),
      });
    }
    if (missingPriceCount > 0) {
      issues.push({
        id: "missing-price",
        title: `${missingPriceCount} fill-up${missingPriceCount === 1 ? '' : 's'} missing price`,
        details: sortedByDate
          .filter((fill) => !Number(fill.pricePerLiter))
          .map(createFillupHealthDetail),
      });
    }
    if (invalidVolumeCount > 0) {
      issues.push({
        id: "invalid-liters",
        title: `${invalidVolumeCount} fill-up${invalidVolumeCount === 1 ? '' : 's'} with invalid liters`,
        details: sortedByDate
          .filter((fill) => Number(fill.liters) <= 0)
          .map(createFillupHealthDetail),
      });
    }
    if (odometerReversalCount > 0) {
      issues.push({
        id: "odometer-reversal",
        title: `${odometerReversalCount} odometer reversal${odometerReversalCount === 1 ? '' : 's'} by date order`,
        details: sortedByDate
          .filter((fill, index) => index > 0 && Number(fill.odometer) < Number(sortedByDate[index - 1].odometer))
          .map(createFillupHealthDetail),
      });
    }
    if (suspiciousEfficiencyCount > 0) {
      issues.push({
        id: "suspicious-efficiency",
        title: `${suspiciousEfficiencyCount} unusual efficiency result${suspiciousEfficiencyCount === 1 ? '' : 's'}`,
        details: tripData
          .filter((trip) => trip.kmPerLiter > 0 && (trip.kmPerLiter < 4 || trip.kmPerLiter > 30))
          .map((trip) => `${trip.date} - ${formatEfficiency2Dec(trip.kmPerLiter)} km/L`),
      });
    }
    if (partialFillCount > 0) {
      issues.push({
        id: "partial-fill",
        title: `${partialFillCount} partial fill-up${partialFillCount === 1 ? '' : 's'} may affect averages`,
        details: sortedByDate
          .filter((fill) => fill.isPartial || fill.partialFill)
          .map(createFillupHealthDetail),
      });
    }

    if (hollowMaintenance.length > 0) {
      issues.push({
        id: "maintenance-hollow",
        title: `${hollowMaintenance.length} hollow maintenance record${hollowMaintenance.length === 1 ? '' : 's'} with missing service data`,
        details: hollowMaintenance.map(createMaintenanceHealthDetail),
      });
    }
    if (missingMaintenanceOdometer.length > 0) {
      issues.push({
        id: "maintenance-missing-odometer",
        title: `${missingMaintenanceOdometer.length} maintenance entr${missingMaintenanceOdometer.length === 1 ? 'y is' : 'ies are'} missing odometer`,
        details: missingMaintenanceOdometer.map(createMaintenanceHealthDetail),
      });
    }
    if (missingMaintenanceMapping.length > 0) {
      issues.push({
        id: "maintenance-missing-mapping",
        title: `${missingMaintenanceMapping.length} maintenance entr${missingMaintenanceMapping.length === 1 ? 'y has' : 'ies have'} missing category or system mapping`,
        details: missingMaintenanceMapping.map(createMaintenanceHealthDetail),
      });
    }
    if (duplicateMaintenanceGroups.length > 0) {
      issues.push({
        id: "maintenance-duplicates",
        title: `${duplicateMaintenanceGroups.length} duplicate maintenance group${duplicateMaintenanceGroups.length === 1 ? '' : 's'} found`,
        details: duplicateMaintenanceGroups.map((group) => ({
          ...createMaintenanceHealthDetail(group[0]),
          label: `${getMaintenanceHealthLabel(group[0])} · ${group.length} copies`,
        })),
      });
    }
    if (missingMaintenanceKeyFields.length > 0) {
      issues.push({
        id: "maintenance-missing-keys",
        title: `${missingMaintenanceKeyFields.length} maintenance entr${missingMaintenanceKeyFields.length === 1 ? 'y is' : 'ies are'} missing stable keys`,
        details: missingMaintenanceKeyFields.map(createMaintenanceHealthDetail),
      });
    }
    if (visibleTombstones.length > 0) {
      issues.push({
        id: "maintenance-visible-tombstones",
        title: `${visibleTombstones.length} deleted maintenance record${visibleTombstones.length === 1 ? '' : 's'} still present in active state`,
        details: visibleTombstones.map(createMaintenanceHealthDetail),
      });
    }
    if (localOnlySystems.length > 0) {
      issues.push({
        id: "taxonomy-local-systems",
        title: `${localOnlySystems.length} custom maintenance system${localOnlySystems.length === 1 ? '' : 's'} not uploaded to cloud`,
        details: localOnlySystems.map((record) => getTaxonomyRecordLabel(record)),
      });
    }
    if (localOnlyCategories.length > 0) {
      issues.push({
        id: "taxonomy-local-categories",
        title: `${localOnlyCategories.length} custom maintenance categor${localOnlyCategories.length === 1 ? 'y is' : 'ies are'} not uploaded to cloud`,
        details: localOnlyCategories.map((record) => getTaxonomyRecordLabel(record)),
      });
    }
    if (cloudOnlyTaxonomy.length > 0) {
      issues.push({
        id: "taxonomy-cloud-only",
        title: `${cloudOnlyTaxonomy.length} cloud maintenance setup item${cloudOnlyTaxonomy.length === 1 ? '' : 's'} not on this device`,
        details: cloudOnlyTaxonomy.map((record) => getTaxonomyRecordLabel(record)),
      });
    }
    if (changedTaxonomy.length > 0) {
      issues.push({
        id: "taxonomy-changed",
        title: `${changedTaxonomy.length} maintenance setup item${changedTaxonomy.length === 1 ? '' : 's'} differ from cloud`,
        details: changedTaxonomy.map((record) => getTaxonomyRecordLabel(record.local || record.cloud || record)),
      });
    }
    if (maintenanceMissingCloudMapping.length > 0) {
      issues.push({
        id: "maintenance-missing-cloud-mapping",
        title: `${maintenanceMissingCloudMapping.length} maintenance entr${maintenanceMissingCloudMapping.length === 1 ? 'y needs' : 'ies need'} cloud category mapping`,
        details: maintenanceMissingCloudMapping.map(createMaintenanceHealthDetail),
      });
    }

    const issuesWithKeys = issues.map((issue) => ({
      ...issue,
      dismissKey: createDataHealthIssueKey(activeVehicle?.id, issue),
    }));
    const visibleIssues = issuesWithKeys.filter((issue) => !dismissedHealthWarnings.includes(issue.dismissKey));

    return {
      status: visibleIssues.length === 0 ? 'good' : visibleIssues.length <= 2 ? 'review' : 'attention',
      issues: visibleIssues,
      totalIssues: issues.length,
      dismissedCount: issuesWithKeys.length - visibleIssues.length,
    };
  })();

  const toggleHealthIssue = (issueId) => {
    setExpandedHealthIssueIds((current) =>
      current.includes(issueId)
        ? current.filter((id) => id !== issueId)
        : [...current, issueId],
    );
  };

  const handleHealthDetailAction = (detail) => {
    if (!detail || typeof detail === 'string') return;

    if (detail.actionType === 'maintenance' && detail.id) {
      navigate(`/maintenance/edit/${detail.id}`);
      return;
    }

    if (detail.actionType === 'fillup') {
      navigate('/history');
    }
  };

  const persistDismissedHealthWarnings = (nextDismissed) => {
    setDismissedHealthWarnings(nextDismissed);
    localStorage.setItem(DATA_HEALTH_DISMISSED_KEY, JSON.stringify(nextDismissed));
  };

  const dismissHealthIssue = (issue) => {
    if (!issue.dismissKey) return;
    persistDismissedHealthWarnings([
      ...new Set([...dismissedHealthWarnings, issue.dismissKey]),
    ]);
    setExpandedHealthIssueIds((current) => current.filter((id) => id !== issue.id));
  };

  const restoreDismissedHealthWarnings = () => {
    const activeVehiclePrefix = `${activeVehicle?.id || 'unknown-vehicle'}|`;
    const nextDismissed = dismissedHealthWarnings.filter((key) => !key.startsWith(activeVehiclePrefix));
    persistDismissedHealthWarnings(nextDismissed);
  };

  const graphs = [
    { id: 'efficiency', title: t('efficiency_history'), subtitle: t('km_per_liter_over_time'), icon: TrendUp, color: 'emerald', data: tripData.map(t => t.kmPerLiter), labels: tripData.map(t => t.date) },
    { id: 'spending', title: t('monthly_spending'), subtitle: t('total_spent'), icon: Wallet, color: 'blue', data: monthlyGroups.map(g => g.totalCost).reverse(), labels: monthlyGroups.map(g => format(new Date(g.key + '-01'), 'MMM yy')).reverse() },
    { id: 'price', title: t('fuel_price_evolution'), subtitle: t('price'), icon: CurrencyDollar, color: 'indigo', data: activeVehicleFillUps.map(f => f.pricePerLiter), labels: activeVehicleFillUps.map(f => format(new Date(f.timestamp), 'MMM d')) },
    { id: 'costs', title: t('trip_cost_distribution'), subtitle: t('total_spent'), icon: Pulse, color: 'violet', data: tripData.map(t => t.tripCost), labels: tripData.map(t => t.date) },
  ];

  const paginate = (newIndex) => {
    setActiveGraphIndex(newIndex);
  };

  const currentGraph = graphs[activeGraphIndex];

  return (
    <PageWrapper className="space-y-8 pb-10">
      <AIInsightsModal />
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('analytics')}</h2>
        <div className="flex items-center gap-1.5">
          {isLiquid && (
            <span
              className={cn(
                "rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase",
                dataHealth.status === 'good'
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : dataHealth.status === 'review'
                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : "bg-red-500/15 text-red-600 dark:text-red-400",
              )}
            >
              Data Health · {dataHealth.status === 'good' ? 'Good' : dataHealth.status === 'review' ? 'Review' : 'Attention'}
            </span>
          )}
          <div className="bg-emerald-500/10 px-3 py-1 rounded-full">
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">{activeVehicle?.name || t('active_vehicle')}</span>
          </div>
        </div>
      </div>

      {isLiquid && (
        <div className="aurora-beam-wrap shadow-lg">
          <div className="aurora-beam-inner bg-white/95 p-3.5 dark:bg-[#081018]">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('open-ai-copilot', { detail: { mode: null } }))}
                className="flex min-w-0 items-center gap-2 text-start"
              >
                <Sparkle weight="fill" className="h-4 w-4 shrink-0 text-cyan-400" />
                <span className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                  {t('ask_aurora_copilot')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('open-ai-copilot', { detail: { mode: 'chat' } }))}
                className="shrink-0 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 px-3 py-1 text-[10px] font-extrabold text-white shadow-sm active:scale-95"
              >
                {t('open_copilot')}
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {[
                { mode: 'chat', label: 'Chat + Voice' },
                { mode: 'insights', label: 'AI Insights' },
                { mode: 'monthly-report', label: 'Monthly Report' },
              ].map((item) => (
                <button
                  key={item.mode}
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('open-ai-copilot', { detail: { mode: item.mode } }))}
                  className="rounded-xl border border-slate-200/80 bg-slate-100/80 px-2 py-1.5 text-[10px] font-bold text-slate-700 transition hover:border-cyan-400 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarBlank weight="duotone" className="w-4 h-4 text-emerald-500" />
            <h3 className="text-sm font-bold">{t('monthly_insights')}</h3>
          </div>
          
          <div className="relative" ref={dropdownRef}>
            <button onClick={() => setIsMonthDropdownOpen(!isMonthDropdownOpen)} className="flex items-center gap-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-full px-4 py-2 text-[10px] font-bold shadow-sm">
              <span>{selectedData?.monthLabel}</span>
              <CaretDown weight="duotone" size={14} className={cn("text-slate-400 transition-transform", isMonthDropdownOpen && "rotate-180")} />
            </button>
            <AnimatePresence>
              {isMonthDropdownOpen && (
                <MotionDiv initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className={cn("absolute top-full mt-2 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl z-50", isRtl ? "left-0" : "right-0")}>
                  <div className="p-1 max-h-60 overflow-y-auto no-scrollbar">
                    {yearsWithMonths.map(([year, months]) => (
                      <div key={year}>
                        <div className="px-3 py-1 text-[9px] font-black text-slate-400 uppercase tracking-widest">{year}</div>
                        {months.map(g => (
                          <button key={g.key} onClick={() => { setSelectedMonth(g.key); setIsMonthDropdownOpen(false); }} className={cn("w-full text-start px-3 py-2 rounded-xl text-xs font-bold", selectedMonth === g.key ? "bg-emerald-500 text-white" : "hover:bg-slate-50 dark:hover:bg-white/5")}>
                            {t(format(new Date(g.key + '-01'), 'MMMM'))}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                </MotionDiv>
              )}
            </AnimatePresence>
          </div>
        </div>

        {selectedData && (
          <div className="grid grid-cols-2 gap-3">
             <div className={cn("col-span-2 relative overflow-hidden rounded-[2rem] p-6 text-white shadow-xl bg-gradient-to-br", isLiquid ? "from-emerald-500 to-cyan-600" : "from-emerald-500 to-teal-600")}>
                <div className="relative z-10">
                   <p className="text-[10px] font-bold uppercase opacity-80 mb-1">{selectedData.monthLabel} {t('spend')}</p>
                   <div className="flex items-baseline gap-2">
                      <span className="text-5xl font-black">{selectedData.totalCost.toFixed(0)}</span>
                      <span className="text-sm font-bold opacity-80">EGP</span>
                   </div>
                   <div className="flex items-center gap-4 mt-6">
                      <div className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl"><Pulse weight="duotone" size={14}/> <span className="text-xs font-bold">{selectedData.fills.length} {t('trips')}</span></div>
                      <div className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl"><TrendUp weight="duotone" size={14}/> <span className="text-xs font-bold">{formatEfficiency2Dec(selectedData.avgEff)}</span></div>
                   </div>
                </div>
             </div>
             <div className={cn("rounded-3xl p-5", isLiquid ? "lg-surface" : "bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10")}>
                <div className="flex items-center gap-2 mb-3"><CurrencyDollar weight="duotone" className={cn("w-4 h-4", isLiquid ? "text-cyan-500" : "text-indigo-500")}/><p className="text-[10px] font-bold text-slate-400 uppercase">{t('cost_per_km')}</p></div>
                <div className="flex items-baseline gap-1"><span className={cn("text-2xl font-bold", isLiquid && "text-cyan-600 dark:text-cyan-400")}>{selectedData.costPerKm.toFixed(2)}</span><span className="text-[10px] text-slate-500">EGP</span></div>
             </div>
             <div className={cn("rounded-3xl p-5", isLiquid ? "lg-surface" : "bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10")}>
                <div className="flex items-center gap-2 mb-3"><Gauge weight="duotone" className={cn("w-4 h-4", isLiquid ? "text-emerald-500" : "text-amber-500")}/><p className="text-[10px] font-bold text-slate-400 uppercase">{t('distance')}</p></div>
                <div className="flex items-baseline gap-1"><span className="text-2xl font-bold">{selectedData.distance.toLocaleString()}</span><span className="text-[10px] text-slate-500">KM</span></div>
             </div>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Trophy weight="duotone" className="w-4 h-4 text-amber-500" />
          <h3 className="text-sm font-bold">{t('all_time_records')}</h3>
        </div>
        <div className="grid grid-cols-3 gap-3">
           <MetricCard variant="default" className="flex flex-col gap-2 p-4 border border-emerald-500/10">
              <span className="text-[9px] font-bold uppercase text-slate-400">{t('best_efficiency')}</span>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tracking-tighter">{formatEfficiency2Dec(bestTrip.kmPerLiter)}</p>
              <p className="text-[10px] text-slate-500">{bestTrip.date}</p>
           </MetricCard>
           <MetricCard variant="secondary" className="flex flex-col gap-2 p-4 border border-red-500/10">
              <span className="text-[9px] font-bold uppercase text-slate-400">{t('worst_efficiency')}</span>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tracking-tighter">{formatEfficiency2Dec(worstTrip.kmPerLiter)}</p>
              <p className="text-[10px] text-slate-500">{worstTrip.date}</p>
           </MetricCard>
           <MetricCard variant="default" className="flex flex-col gap-2 p-4 border border-indigo-500/10">
              <span className="text-[9px] font-bold uppercase text-slate-400">{t('tyre_profile')}</span>
              <p className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                {activeVehicle?.tyreSize ? `${activeVehicle.tyreSize.width}/${activeVehicle.tyreSize.aspectRatio} R${activeVehicle.tyreSize.rimSize}` : '-'}
              </p>
              <p className="text-[10px] text-slate-500 truncate">{activeVehicle?.name}</p>
           </MetricCard>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Gauge weight="duotone" className="w-4 h-4 text-blue-500" />
          <h3 className="text-sm font-bold">{t('efficiency_levels')}</h3>
        </div>

        <Card className="p-5">
          {efficiencyThresholds.ready ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t('vehicle_baseline')}
                  </p>
                  <p className="text-2xl font-black text-slate-900 dark:text-white">
                    {efficiencyThresholds.baseline.toFixed(2)} km/L
                  </p>
                </div>
                <div className="text-end">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t('samples_used')}
                  </p>
                  <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                    {efficiencyThresholds.sampleCount}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-red-50 dark:bg-red-500/10 p-3 border border-red-100 dark:border-red-500/20">
                  <p className="text-[9px] font-black uppercase text-red-500 mb-1">
                    {t('low_level')}
                  </p>
                  <p className="text-xs font-bold text-red-700 dark:text-red-300">
                    &lt; {efficiencyThresholds.low.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/10 p-3 border border-amber-100 dark:border-amber-500/20">
                  <p className="text-[9px] font-black uppercase text-amber-500 mb-1">
                    {t('normal_level')}
                  </p>
                  <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                    {efficiencyThresholds.low.toFixed(2)}-{efficiencyThresholds.high.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 p-3 border border-emerald-100 dark:border-emerald-500/20">
                  <p className="text-[9px] font-black uppercase text-emerald-500 mb-1">
                    {t('efficient_level')}
                  </p>
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    {'>='} {efficiencyThresholds.high.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {t('thresholds_learning')}
              </p>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {t('thresholds_learning_description', {
                  count: efficiencyThresholds.sampleCount,
                  required: efficiencyThresholds.minSampleSize,
                })}
              </p>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {t('predictive_daily_distance')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('predictive_daily_distance_description')}
              </p>
            </div>
            <div className="text-end">
              <p className="text-2xl font-black text-slate-900 dark:text-white">
                {predictiveDailyDistance > 0 ? predictiveDailyDistance.toFixed(1) : '-'}
              </p>
              <p className="text-[10px] font-bold uppercase text-slate-400">
                {t('km_day')}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Data Health
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Quick checks for entries that can distort stats, forecasts, or sync review.
              </p>
              {dataHealth.dismissedCount > 0 && (
                <button
                  type="button"
                  onClick={restoreDismissedHealthWarnings}
                  className="mt-2 text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-300"
                >
                  Restore {dataHealth.dismissedCount} hidden
                </button>
              )}
            </div>
            <span
              className={cn(
                "rounded-full px-3 py-1 text-[10px] font-black uppercase",
                dataHealth.status === 'good'
                  ? "bg-emerald-500/10 text-emerald-500"
                  : dataHealth.status === 'review'
                    ? "bg-amber-500/10 text-amber-500"
                    : "bg-red-500/10 text-red-500",
              )}
            >
              {dataHealth.status === 'good' ? 'Good' : dataHealth.status === 'review' ? 'Review' : 'Attention'}
            </span>
          </div>
          {dataHealth.issues.length === 0 ? (
            <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-500/10 p-3 text-xs font-bold text-emerald-600 dark:text-emerald-300">
              <Circle weight="fill" className="h-2 w-2" />
              No obvious data issues found for this vehicle.
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {dataHealth.issues.map((issue) => {
                const isExpanded = expandedHealthIssueIds.includes(issue.id);

                return (
                  <div
                    key={issue.id}
                    className="rounded-2xl bg-slate-50 text-xs font-bold text-slate-600 dark:bg-white/[0.04] dark:text-slate-300"
                  >
                    <div className="flex items-start gap-2 p-3">
                      <button
                        type="button"
                        onClick={() => toggleHealthIssue(issue.id)}
                        className="flex min-w-0 flex-1 items-start gap-2 text-start"
                      >
                        <Warning weight="duotone" className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        <span className="flex-1">{issue.title}</span>
                        <CaretDown
                          weight="bold"
                          className={cn(
                            "mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform",
                            isExpanded && "rotate-180",
                          )}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => dismissHealthIssue(issue)}
                        className="shrink-0 rounded-lg bg-slate-200/70 px-2 py-1 text-[10px] font-black uppercase text-slate-500 transition hover:bg-slate-300 dark:bg-white/10 dark:text-slate-300 dark:hover:bg-white/15"
                      >
                        Dismiss
                      </button>
                    </div>
                    {isExpanded && (
                      <div className="border-t border-slate-200 px-4 pb-3 pt-2 dark:border-white/10">
                        <div className="max-h-32 space-y-1 overflow-y-auto pr-1">
                          {issue.details.map((detail, detailIndex) => {
                            const detailLabel = typeof detail === 'string' ? detail : detail.label;
                            const hasAction = typeof detail !== 'string' && detail.actionType;

                            return (
                              <div
                                key={`${issue.id}-${detailIndex}-${detailLabel}`}
                                className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-[11px] font-semibold text-slate-500 dark:bg-slate-950/40 dark:text-slate-400"
                              >
                                <span className="min-w-0 flex-1">{detailLabel}</span>
                                {hasAction && (
                                  <button
                                    type="button"
                                    onClick={() => handleHealthDetailAction(detail)}
                                    className="shrink-0 rounded-lg bg-emerald-500/10 px-2 py-1 text-[10px] font-black uppercase text-emerald-600 transition hover:bg-emerald-500/20 dark:text-emerald-300"
                                  >
                                    Open
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </section>

      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Pulse weight="duotone" className="w-4 h-4 text-emerald-500" />
            <h3 className="text-sm font-bold">{t('trends_visualization')}</h3>
          </div>
          
          {!isLiquid && (
            <div className="relative" ref={graphDropdownRef}>
              <button onClick={() => setIsGraphDropdownOpen(!isGraphDropdownOpen)} className="flex items-center gap-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-full px-4 py-2 text-[10px] font-bold shadow-sm">
                <span>{currentGraph.title}</span>
                <CaretDown weight="duotone" size={14} className={cn("text-slate-400 transition-transform", isGraphDropdownOpen && "rotate-180")} />
              </button>
              <AnimatePresence>
                {isGraphDropdownOpen && (
                  <MotionDiv initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className={cn("absolute top-full mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl z-50", isRtl ? "left-0" : "right-0")}>
                    <div className="p-1">
                      {graphs.map((g, idx) => {
                        const Icon = g.icon;
                        return (
                          <button key={g.id} onClick={() => { paginate(idx); setIsGraphDropdownOpen(false); }} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-start", activeGraphIndex === idx ? "bg-emerald-500 text-white" : "hover:bg-slate-50 dark:hover:bg-white/5")}>
                            <Icon size={16}/> <div><p className="text-xs font-bold">{g.title}</p><p className="text-[9px] opacity-70">{g.subtitle}</p></div>
                          </button>
                        );
                      })}
                    </div>
                  </MotionDiv>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        {isLiquid && (
          <div className="lg-surface grid grid-cols-4 gap-1 rounded-2xl p-1">
            {graphs.map((g, idx) => {
              const isActive = activeGraphIndex === idx;
              const shortNames = {
                efficiency: 'Eff',
                spending: 'Spend',
                price: 'Price',
                costs: 'Trips',
              };
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => paginate(idx)}
                  className={cn(
                    "relative rounded-xl py-1.5 text-[11px] font-bold transition-colors",
                    isActive ? "text-white" : "text-slate-500 dark:text-slate-400",
                  )}
                >
                  {isActive && (
                    <MotionDiv
                      layoutId="liquidAnalyticsGraphTab"
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 shadow-sm"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">{shortNames[g.id] || g.title}</span>
                </button>
              );
            })}
          </div>
        )}
        
        <div className="relative min-h-[350px]">
           <Card className="p-6 h-full">
              <div className="flex items-center gap-3 mb-8">
                 <div className={cn("w-10 h-10 rounded-2xl flex items-center justify-center", isLiquid ? "bg-cyan-500/15 text-cyan-500" : `bg-${currentGraph.color}-500/10 text-${currentGraph.color}-500`)}>
                    <currentGraph.icon size={20} />
                 </div>
                 <div>
                    <h3 className="text-base font-bold">{currentGraph.title}</h3>
                    <p className="text-[10px] font-bold uppercase opacity-50">{currentGraph.subtitle}</p>
                 </div>
              </div>
              
              <div className="h-[200px]">
                 {currentGraph.id === 'spending' || currentGraph.id === 'costs' ? (
                   <Bar options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} data={{ labels: currentGraph.labels, datasets: [{ data: currentGraph.data, backgroundColor: isLiquid ? '#06b6d4' : '#10b981', borderRadius: 6 }] }} />
                 ) : (
                   <Line options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} data={{ labels: currentGraph.labels, datasets: [{ data: currentGraph.data, borderColor: '#10b981', tension: 0.4, fill: false }] }} />
                 )}
              </div>

              <div className="flex justify-center gap-1.5 mt-8">
                 {graphs.map((_, idx) => (
                    <button key={idx} onClick={() => paginate(idx)} className={cn("h-1 rounded-full transition-all", activeGraphIndex === idx ? (isLiquid ? "w-6 bg-cyan-500" : "w-6 bg-emerald-500") : "w-2 bg-slate-200 dark:bg-white/10")} />
                 ))}
              </div>
           </Card>
           
           {!isLiquid && (
             <>
               <button onClick={() => paginate((activeGraphIndex - 1 + graphs.length) % graphs.length)} className={cn("absolute top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-emerald-500 z-10", isRtl ? "right-[-40px]" : "left-[-40px]")}>
                 <CaretLeft weight="duotone" size={32} className={isRtl ? "rotate-180" : ""}/>
               </button>
               <button onClick={() => paginate((activeGraphIndex + 1) % graphs.length)} className={cn("absolute top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-emerald-500 z-10", isRtl ? "left-[-40px]" : "right-[-40px]")}>
                 <CaretRight weight="duotone" size={32} className={isRtl ? "rotate-180" : ""}/>
               </button>
             </>
           )}
        </div>
      </section>
    </PageWrapper>
  );
}

