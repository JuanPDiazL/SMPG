import re
import numpy as np
import scipy.stats as sp
import pandas as pd
from collections import deque
from typing import List, Optional, Union

# Dictionary that correlates the period name
# with the number of periods that fit in a year
yearly_periods = {
    'Month': 12,
    'Dekad': 36,
    'Pentad': 72,
}

STARTED_STR = 'Started'
POSSIBLE_START_STR = 'Possible Start'
NO_START_STR = 'No Start'
LATE_STR = 'Late'
NO_REFERENCE_STR = 'No Reference'
YET_TO_START_STR = 'Yet to Start'

# The names shown for the plugin's and the web report's ids (statistics, chart series, table
# rows and titles, card types), in one place: the ids stay as they are (they're the data's keys,
# saved in layouts, Parameters.json and Rich Text tokens), only their names change here. Each id
# has its "name", and may have a "short" name (shown in table rows) and a "unit" (shown after a
# table's value). A name can hold {period} or {period_lower}, the data's period unit ("Dekad",
# "dekad"). The report receives this table in data.js (display_names_json, see getDisplayName())
DISPLAY_NAMES = {
    # Statistics: the maps', and the values shown in the charts' tables
    'None': {'name': 'None'},
    'Current Accumulation to Present': {'name': 'Accumulation to Date (mm)', 'short': 'Current Accumulation', 'unit': 'mm'},
    'Current Accumulation to Forecast': {'name': 'Current Accumulation to Forecast', 'short': 'Accumulation with Forecast', 'unit': 'mm'},
    'Average Total': {'name': 'Season LTA (mm)'},
    'LTA': {'name': 'LTA', 'unit': 'mm'},
    'LTA up to Current Period': {'name': 'LTA up to Current Period', 'short': 'LTA', 'unit': 'mm'},
    'St. Dev.': {'name': 'St. Dev.', 'unit': 'mm'},
    'Current Period Pct. of Avg.': {'name': 'Current {period}, % of LTA'},
    'Total up to Current Period Pct. of Avg.': {'name': 'Accumulation to Date, % of LTA', 'short': '% of LTA', 'unit': '%'},
    'Total up to Forecast Pct. of Avg.': {'name': 'Accumulation + Fcst, % of LTA'},
    'Forecast 1st Period Pct. of Avg.': {'name': 'Forecasted Period 1, % of LTA'},
    'Forecast 2nd Period Pct. of Avg.': {'name': 'Forecasted Period 2, % of LTA'},
    'Forecast 3rd Period Pct. of Avg.': {'name': 'Forecasted Period 3, % of LTA'},
    'Forecast Accumulation Pct. of Avg.': {'name': 'Forecasted Period, % of LTA'},
    'Current Season Pctl.': {'name': 'Accumulation to Date, Pctl.', 'short': 'Current Season Pctl.', 'unit': '%'},
    'Forecast Pctl.': {'name': 'Accumulation + Fcst, Pctl.', 'short': 'Forecast Pctl.', 'unit': '%'},
    'Seasonal 67 Pctl.': {'name': 'Seasonal 67 Pctl.', 'short': '67 Percentile', 'unit': 'mm'},
    'Seasonal 33 Pctl.': {'name': 'Seasonal 33 Pctl.', 'short': '33 Percentile', 'unit': 'mm'},
    'Seasonal 11 Pctl.': {'name': 'Seasonal 11 Pctl.', 'short': '11 Percentile', 'unit': 'mm'},
    'Seasonal Forecast 67 Pctl.': {'name': 'Seasonal Forecast 67 Pctl.', 'short': '67 Percentile', 'unit': 'mm'},
    'Seasonal Forecast 33 Pctl.': {'name': 'Seasonal Forecast 33 Pctl.', 'short': '33 Percentile', 'unit': 'mm'},
    'Seasonal Forecast 11 Pctl.': {'name': 'Seasonal Forecast 11 Pctl.', 'short': '11 Percentile', 'unit': 'mm'},
    'Ensemble Med.': {'name': 'Ens.', 'unit': 'mm'},
    'Ensemble Med. w. Forecast': {'name': 'Ens.+Fcst', 'unit': 'mm'},
    'Ensemble Med. Pct. of Avg.': {'name': 'Ens., % of LTA (Sel. Yrs.)', 'short': 'Ens. % of LTA', 'unit': '%'},
    'Ensemble Med. w Forecast Pct. of Avg.': {'name': 'Ens.+Fcst, % of LTA (Sel. Yrs.)', 'short': 'Ens.+Fcst % of LTA', 'unit': '%'},
    'Ensemble Med. Pctl.': {'name': 'Ens., Pctl. (Sel. Yrs.)', 'short': 'Ens. Pctl.', 'unit': '%'},
    'Ensemble Med. Pctl. w. Forecast': {'name': 'Ens.+Fcst, Pctl. (Sel. Yrs.)', 'short': 'Ens.+Fcst Pctl.', 'unit': '%'},
    'Probability Above Normal': {'name': 'Prob. Above Normal (Sel. Yrs.)', 'short': 'Above Normal', 'unit': '%'},
    'Probability of Normal': {'name': 'Prob. Normal (Sel. Yrs.)', 'short': 'Normal', 'unit': '%'},
    'Probability Below Normal': {'name': 'Prob. Below Normal (Sel. Yrs.)', 'short': 'Below Normal', 'unit': '%'},
    'Probability Above Normal w. Forecast': {'name': 'Prob. Above Normal +Fcst (Sel. Yrs.)', 'short': 'Above Normal', 'unit': '%'},
    'Probability of Normal w. Forecast': {'name': 'Prob. Normal +Fcst (Sel. Yrs.)', 'short': 'Normal', 'unit': '%'},
    'Probability Below Normal w. Forecast': {'name': 'Prob. Below Normal +Fcst (Sel. Yrs.)', 'short': 'Below Normal', 'unit': '%'},
    'Start of Season': {'name': 'Current SOS'},
    'Start of Season of Avg.': {'name': 'Start of Season of Avg.', 'short': 'Median SOS'},
    'Start of Season Anomaly': {'name': 'SOS Anomaly', 'short': 'SOS anomaly'},
    'Forecast Start of Season': {'name': 'Forecast Start of Season', 'short': 'SOS with forecast'},
    'Forecast Start of Season Anomaly': {'name': 'Forecast Start of Season Anomaly', 'short': 'SOS anomaly with forecast'},
    # the year in view's map (YEAR_IN_VIEW_MAP_STAT in yearInView.js); with a year, "<year>, <short>"
    'Year in View: % of Average': {'name': 'Year in View, % of LTA', 'short': '% of LTA'},

    # Chart series that are only in the report
    'Climatology Average': {'name': 'LTA'},
    'LTA (Sel. Yrs.)': {'name': 'LTA (Sel. Yrs.)'},
    'LTA±20%': {'name': 'LTA±20%'},
    'LTA±St. Dev.': {'name': 'LTA±St. Dev.'},
    '(33, 67) Pctl.': {'name': 'Normal Range (33–67 Pctl.)'},
    'Current Season': {'name': 'Current Season'},
    'Current Season Accumulation': {'name': 'Current Season Accumulation'},
    'Forecast': {'name': 'Forecast'},
    'Forecast Accumulation': {'name': 'Forecast Accumulation'},
    'E. LTA±St. Dev.': {'name': 'Ens. Mean ± St. Dev.'},
    'E. LTA w. Forecast±St. Dev.': {'name': 'Ens.+Fcst Mean ± St. Dev.'},
    'E. (33, 67) Pctl.': {'name': 'Ens. Range (33–67 Pctl.)'},
    'E. w. Forecast (33, 67) Pctl.': {'name': 'Ens.+Fcst Range (33–67 Pctl.)'},
    'Seasonal Accumulation': {'name': 'Seasonal Accumulation'},
    'Seasonal Accumulation to Present': {'name': 'Seasonal Accumulation'},
    'Seasonal Accumulation to Forecast': {'name': 'Forecasted Period'},
    '67 Pctl.': {'name': '67 Pctl.'},
    '33 Pctl.': {'name': '33 Pctl.'},
    'D0: 31 Pctl.': {'name': 'D0: 31 Pctl.'},
    'D1: 21 Pctl.': {'name': 'D1: 21 Pctl.'},
    'D2: 11 Pctl.': {'name': 'D2: 11 Pctl.'},
    'D3: 6 Pctl.': {'name': 'D3: 6 Pctl.'},
    'D4: 3 Pctl.': {'name': 'D4: 3 Pctl.'},

    # Chart labels: the start of season lines (the median's is Start of Season of Avg.'s short
    # name), the current period, the monitoring season
    'SOS of Current Season': {'name': 'SOS Current Season'},
    'Possible SOS': {'name': 'Possible SOS'},
    'SOS of Forecast': {'name': 'SOS of Forecast'},
    'Possible SOS of Forecast': {'name': 'Possible SOS of Forecast'},
    'Current Period': {'name': 'Current {period_lower}'},
    'Monitoring Season': {'name': 'Monitoring Season'},

    # Table titles and column headers
    'Assessment at EOS': {'name': 'Assessment at EOS'},
    'Assessment at Current Period': {'name': 'Assessment at Current {period}'},
    'EOS Statistics': {'name': 'EOS Statistics'},
    'Probability at EOS': {'name': 'Probability at EOS'},
    'Start of Season (SOS)': {'name': 'Start of Season (SOS)'},
    'Historical Rainfall Statistics': {'name': 'Historical Rainfall Statistics'},
    'Current Season Statistics': {'name': 'Current Season Statistics'},
    'Sel. Yrs.': {'name': 'Sel. Yrs.'},
    'Clim.': {'name': 'Clim.'},

    # Card types (smpgCardType, saved in layouts)
    'Empty Widget': {'name': 'Empty Widget'},
    'Seasonal Accumulations': {'name': 'Seasonal Accumulations'},
    'Current Year Status': {'name': 'Current Season'},
    'Ensemble': {'name': 'Ensemble'},
    'Ensemble with Forecast': {'name': 'Ensemble with Forecast'},
    'Seasonal Accumulation Percentiles': {'name': 'Seasonal Accumulation Percentiles'},
    'Seasonal Accumulation Percentiles with Forecast': {'name': 'Seasonal Accumulation Percentiles with Forecast'},
    'Map': {'name': 'Map'},
    'Rich Text': {'name': 'Rich Text'},
}

def display_name(key: str, short: bool = False, period_unit: Optional[str] = None) -> str:
    """Returns the name shown for an id (see DISPLAY_NAMES); the id itself if it has none.

    Args:
        key (str): The id, e.g. 'Total up to Current Period Pct. of Avg.'.
        short (bool, optional): The short name, when the id has one. Defaults to False.
        period_unit (str, optional): The data's period unit, e.g. 'Dekad', for {period} and
            {period_lower}. Defaults to 'Period'.

    Returns:
        str: The name.
    """
    entry = DISPLAY_NAMES.get(key)
    if entry is None:
        return key
    name = entry.get('short', entry['name']) if short else entry['name']
    unit = period_unit or 'Period'
    return name.replace('{period}', unit).replace('{period_lower}', unit.lower())

# The map legends, for the QGIS layers and the web report's maps (see build_map_legends()): each
# legend's classes, in order, with their label and color, and the values they take. A class takes
# a value equal to its "value", or one between its "min" and "max" (either can be left out); "min"
# is included and "max" isn't, unless "minIncluded" or "maxIncluded" say otherwise (on the class,
# or on the legend for all its classes). A class with neither takes every value. The report
# receives them in data.js (map_legends_json, see getMapLegend()); the QGIS layers' symbology is
# built from them (see qgis_symbology() in QGISExporter.py)
MAP_LEGENDS = {
    "none": {"classes": [
        {"label": "Uncategorized", "color": "#aaaf"},
    ]},
    "pct-of-average": {"classes": [
        {"label": "0-20", "color": "#85003d", "min": 0, "max": 20},
        {"label": "20-40", "color": "#c1234c", "min": 20, "max": 40},
        {"label": "40-60", "color": "#ef612a", "min": 40, "max": 60},
        {"label": "60-80", "color": "#f99906", "min": 60, "max": 80},
        {"label": "80-90", "color": "#f9c700", "min": 80, "max": 90},
        {"label": "90-110", "color": "#ebe8de", "min": 90, "max": 110},
        {"label": "110-120", "color": "#b7eaff", "min": 110, "max": 120},
        {"label": "120-140", "color": "#5ac2fa", "min": 120, "max": 140},
        {"label": "140-160", "color": "#0089d0", "min": 140, "max": 160},
        {"label": "160-200", "color": "#004cbf", "min": 160, "max": 200},
        {"label": "200-300", "color": "#0f0fbe", "min": 200, "max": 300},
        {"label": "≥300", "color": "#2f2f4f", "min": 300},
    ]},
    "rainfall-total": {"classes": [
        {"label": "0-1", "color": "#f0f0f0", "min": 0, "max": 1},
        {"label": "1-5", "color": "#d9d9d9", "min": 1, "max": 5},
        {"label": "5-10", "color": "#bdbdbd", "min": 5, "max": 10},
        {"label": "10-20", "color": "#d99a5b", "min": 10, "max": 20},
        {"label": "20-30", "color": "#f08a24", "min": 20, "max": 30},
        {"label": "30-50", "color": "#ffa01a", "min": 30, "max": 50},
        {"label": "50-75", "color": "#ffc226", "min": 50, "max": 75},
        {"label": "75-100", "color": "#ffe14d", "min": 75, "max": 100},
        {"label": "100-150", "color": "#fff4a8", "min": 100, "max": 150},
        {"label": "150-200", "color": "#d9f0a3", "min": 150, "max": 200},
        {"label": "200-300", "color": "#addd8e", "min": 200, "max": 300},
        {"label": "300-400", "color": "#78c679", "min": 300, "max": 400},
        {"label": "400-500", "color": "#41ab5d", "min": 400, "max": 500},
        {"label": "500-750", "color": "#238443", "min": 500, "max": 750},
        {"label": "750-1000", "color": "#9fd6f7", "min": 750, "max": 1000},
        {"label": "1000-1500", "color": "#4ea8f2", "min": 1000, "max": 1500},
        {"label": "1500-2000", "color": "#1f6fe0", "min": 1500, "max": 2000},
        {"label": "2000-2500", "color": "#2342c8", "min": 2000, "max": 2500},
        {"label": "2500-3000", "color": "#26309a", "min": 2500, "max": 3000},
        {"label": "3000-4000", "color": "#1b1f6e", "min": 3000, "max": 4000},
        {"label": "4000-5000", "color": "#b77dff", "min": 4000, "max": 5000},
        {"label": "5000-7000", "color": "#8f2bf0", "min": 5000, "max": 7000},
        {"label": "7000-10000", "color": "#c800ff", "min": 7000, "max": 10000},
        {"label": "≥10000", "color": "#ff00e6", "min": 10000},
    ]},
    "probability-below-normal": {"classes": [
        {"label": "0-15", "color": "#2b83ba", "min": 0, "max": 15},
        {"label": "15-30", "color": "#74b7ae", "min": 15, "max": 30},
        {"label": "30-45", "color": "#e7f6b8", "min": 30, "max": 45},
        {"label": "45-60", "color": "#ffe8a4", "min": 45, "max": 60},
        {"label": "60-75", "color": "#feba6e", "min": 60, "max": 75},
        {"label": "75-90", "color": "#ed6e43", "min": 75, "max": 90},
        {"label": "90-100", "color": "#d7191c", "min": 90, "max": 100, "maxIncluded": True},
    ]},
    "probability-normal-or-above": {"classes": [
        {"label": "0-20", "color": "#e0e0e0", "min": 0, "max": 20},
        {"label": "20-40", "color": "#f0f9e8", "min": 20, "max": 40},
        {"label": "40-60", "color": "#bae4bc", "min": 40, "max": 60},
        {"label": "60-80", "color": "#7bccc4", "min": 60, "max": 80},
        {"label": "80-90", "color": "#43a2ca", "min": 80, "max": 90},
        {"label": "90-100", "color": "#0868ac", "min": 90, "max": 100, "maxIncluded": True},
    ]},
    "percentile-classes": {"minIncluded": False, "maxIncluded": True, "classes": [
        {"label": "Exceptionally Dry", "color": "#7e0006", "max": 2},
        {"label": "Extremely Dry", "color": "#e20b00", "min": 2, "max": 5},
        {"label": "Severely Dry", "color": "#e35a1a", "min": 5, "max": 10},
        {"label": "Moderately Dry", "color": "#faaf00", "min": 10, "max": 20},
        {"label": "Abnormally Dry", "color": "#faff0f", "min": 20, "max": 30},
        {"label": "Normal", "color": "#e0e0e0", "min": 30, "max": 70},
        {"label": "Wetter than Normal", "color": "#a6cee3", "min": 70, "max": 90},
        {"label": "Extremely Wet", "color": "#1f78b4", "min": 90},
    ]},
}

def map_stats(ignore_current_season: bool, forecast_length: int, sos: bool) -> List[str]:
    """Returns the map statistics a run offers: the plugin's Map Selection list, and the report's
    map menu (Dataset sets it as properties.map_stats, see mapFields in main.js).

    Args:
        ignore_current_season (bool): Whether the current season is left empty.
        forecast_length (int): The forecast's periods (at most 3 in the form).
        sos (bool): Whether the start of season is detected.

    Returns:
        List[str]: The statistics' keys, in the lists' order.
    """
    if ignore_current_season:
        # the statistics that don't need a current season
        return [
            'Average Total',
            'Ensemble Med. Pct. of Avg.',
            'Probability Below Normal',
            'Probability of Normal',
            'Probability Above Normal',
            'Ensemble Med. Pctl.',
        ]
    return (
        ['Current Accumulation to Present',
         'Average Total',
         'Current Period Pct. of Avg.',
         'Total up to Current Period Pct. of Avg.',
         'Ensemble Med. Pct. of Avg.',
         'Probability Below Normal',
         'Probability of Normal',
         'Probability Above Normal',
         'Ensemble Med. Pctl.',
         'Current Season Pctl.',
         ]
        + (['Forecast Pctl.',
            'Total up to Forecast Pct. of Avg.',
            'Ensemble Med. w Forecast Pct. of Avg.',
            'Ensemble Med. Pctl. w. Forecast',
            'Probability Below Normal w. Forecast',
            'Probability of Normal w. Forecast',
            'Probability Above Normal w. Forecast',
            ]
            if forecast_length > 0 else [])
        # the whole forecasted period always; its periods one by one from 2 periods (with
        # one, the period is the whole forecast)
        + (['Forecast Accumulation Pct. of Avg.'] if forecast_length >= 1 else [])
        + (['Forecast 1st Period Pct. of Avg.',
            'Forecast 2nd Period Pct. of Avg.'
            ]
            if forecast_length >= 2 else [])
        + (['Forecast 3rd Period Pct. of Avg.'] if forecast_length >= 3 else [])
        + (['Start of Season',
            'Start of Season Anomaly',
            ]
            if sos else [])
        # the forecast's SOS is not a map: it's in the Current Year Status chart and table
    )

# Each map statistic's legend (an id of MAP_LEGENDS, or "sos-start" / "sos-anomaly", built from the
# data by build_map_legends())
MAP_STAT_LEGENDS = {
    'None': 'none',
    'Current Accumulation to Present': 'rainfall-total',
    'Average Total': 'rainfall-total',
    'Current Period Pct. of Avg.': 'pct-of-average',
    'Total up to Current Period Pct. of Avg.': 'pct-of-average',
    'Total up to Forecast Pct. of Avg.': 'pct-of-average',
    'Forecast 1st Period Pct. of Avg.': 'pct-of-average',
    'Forecast 2nd Period Pct. of Avg.': 'pct-of-average',
    'Forecast 3rd Period Pct. of Avg.': 'pct-of-average',
    'Forecast Accumulation Pct. of Avg.': 'pct-of-average',
    'Ensemble Med. Pct. of Avg.': 'pct-of-average',
    'Ensemble Med. w Forecast Pct. of Avg.': 'pct-of-average',
    # the year in view's map (YEAR_IN_VIEW_MAP_STAT in yearInView.js)
    'Year in View: % of Average': 'pct-of-average',
    'Probability Below Normal': 'probability-below-normal',
    'Probability Below Normal w. Forecast': 'probability-below-normal',
    'Probability of Normal': 'probability-normal-or-above',
    'Probability of Normal w. Forecast': 'probability-normal-or-above',
    'Probability Above Normal': 'probability-normal-or-above',
    'Probability Above Normal w. Forecast': 'probability-normal-or-above',
    'Ensemble Med. Pctl.': 'percentile-classes',
    'Ensemble Med. Pctl. w. Forecast': 'percentile-classes',
    'Current Season Pctl.': 'percentile-classes',
    'Forecast Pctl.': 'percentile-classes',
    'Start of Season': 'sos-start',
    'Forecast Start of Season': 'sos-start',
    'Start of Season Anomaly': 'sos-anomaly',
    'Forecast Start of Season Anomaly': 'sos-anomaly',
}

# The start of season legend's colors: "No Start", "Possible Start", then one per period of the
# monitoring season; a start after the last of them is shown with it, as "≥<period>", and a start
# at the first one is "≤<period>", as the rain may have started before the monitoring season (see
# get_start_of_season() and build_map_legends())
SOS_START_COLORS = [
    '#fff77d', '#dfd75d',
    '#6e00c9', '#bf4fe0', '#e3adf5', '#0094ad', '#21d6ff', '#8cf2ff', '#00bd2e', '#a1ff96', '#a3ffcc',
    '#f07500', '#ff9126', '#ffb8ab', '#004da8', '#005ce6', '#0070ff', '#f7e8cc', '#e6c996', '#cfa836',
    '#966300',
]

# The start of season anomaly legend: "Yet to Start", then from 4 periods early or more to 4 late
# or more (see sos_anomaly_label()), with the period unit abbreviated in its labels
SOS_ANOMALY_COLORS = {
    YET_TO_START_STR: '#fff77d',
    -4: '#004280', -3: '#0073f0', -2: '#008ff5', -1: '#00a6f5',
    0: '#cccccc',
    1: '#ffd4e6', 2: '#ffc78f', 3: '#ff734a', 4: '#ba0070',
}
PERIOD_UNIT_ABBREVIATIONS = {'Dekad': 'Dk.', 'Pentad': 'Pn.', 'Month': 'Mo.'}

def sos_anomaly_label(anomaly: float, period_unit: str, abbreviate: bool = False) -> str:
    """Returns how a start of season anomaly is written: the data's value, or its map legend's
    label, e.g. "1 Dekad Late", "2 Pentads Early", "≥4 Months Late", "Average" ("1 Dk. Late" when
    abbreviated). Anomalies of 4 periods or more are written "≥4".

    Args:
        anomaly (float): The current start minus the median start, in periods; NaN without a
            current start.
        period_unit (str): The data's period unit, e.g. 'Dekad'.
        abbreviate (bool, optional): The unit abbreviated, for the legend. Defaults to False.

    Returns:
        str: The anomaly's text; YET_TO_START_STR when it's NaN.
    """
    if np.isnan(anomaly):
        return YET_TO_START_STR
    periods = int(abs(anomaly))
    if periods == 0:
        return 'Average'
    count = '≥4' if periods >= 4 else str(periods)
    if abbreviate:
        unit = PERIOD_UNIT_ABBREVIATIONS.get(period_unit, period_unit)
    else:
        unit = period_unit if periods == 1 else f'{period_unit}s'
    return f'{count} {unit} {"Late" if anomaly > 0 else "Early"}'

def build_map_legends(properties) -> dict:
    """Returns the map legends of a dataset: MAP_LEGENDS, and the two built from its data, the
    start of season's ("sos-start": "No Start", "Possible Start" and the monitoring season's
    periods) and its anomaly's ("sos-anomaly", in the data's period unit).

    Args:
        properties (Properties): The dataset's properties (period_unit_id,
            sub_season_monitoring_ids).

    Returns:
        dict: The legends by id, in the format of MAP_LEGENDS.
    """
    starts = [NO_START_STR, POSSIBLE_START_STR] + list(properties.sub_season_monitoring_ids)
    start_classes = []
    for index, (start, color) in enumerate(zip(starts, SOS_START_COLORS)):
        # the last color takes the later starts too, written "≥<period>" by get_start_of_season();
        # the first period is written "≤<period>", as the start may be earlier
        if index == len(SOS_START_COLORS) - 1 and len(starts) > len(SOS_START_COLORS):
            start = f'≥{start}'
        elif index == 2:
            start = f'≤{start}'
        start_classes.append({'label': start, 'color': color, 'value': start})
    unit = properties.period_unit_id
    anomaly_classes = [{'label': YET_TO_START_STR, 'color': SOS_ANOMALY_COLORS[YET_TO_START_STR],
                        'value': YET_TO_START_STR}]
    for anomaly in range(-4, 5):
        anomaly_classes.append({'label': sos_anomaly_label(anomaly, unit, abbreviate=True),
                                'color': SOS_ANOMALY_COLORS[anomaly],
                                'value': sos_anomaly_label(anomaly, unit)})
    return {**MAP_LEGENDS,
            'sos-start': {'classes': start_classes},
            'sos-anomaly': {'classes': anomaly_classes}}

# TODO: separate computation properties from dataset properties
class Properties:
    """This class represents the properties of a time series dataset.

    Attributes:
        dataset_name: name of the dataset file
        period_unit_id: The ID of the period unit (e.g., "Dekad", "Month")
        period_length: The number of periods in a year.
        season_quantity: The number of years in the dataset.
        year_ids: A list of year IDs in the dataset.
        current_season_index: The index of the current period in the dataset
        current_season_id: The year ID for the current year.
        current_season_length: The number of periods in the current year.
        default_place_id: The place the report opens on (see Dataset).
        map_stats: The map statistics the run offers (see map_stats() and Dataset).
    """
    def __init__(self, properties_dict: dict=None) -> None:
        """Constructor

        Args:
            properties_dict (dict, optional): A dictionary of properties. 
                Defaults to None.
        """
        self.dataset_name: str
        self.period_unit_id: str
        self.period_length: int
        self.season_quantity: int

        self.place_ids : list[str]
        self.default_place_id: Optional[str] # computation property
        self.year_ids: list[str]
        self.climatology_year_ids: list[str] # computation property
        self.selected_years: Union[list[str], str] # computation property
        
        self.sub_season_ids: list[str] # computation property
        self.sub_season_monitoring_ids: list[str] # computation property
        self.sub_season_offset: int # computation property

        self.current_season_index: int
        self.current_season_id: str
        self.current_season_length: int

        self.season_start_index: int
        self.season_end_index: int
        self.current_season_trim_index: int
        self.current_season_trim_index_with_forecast: int
        self.forecast_monitoring_length: int # computation property, the forecast periods inside the season

        if properties_dict is not None:
            self.update(properties_dict)

    def update(self, properties: dict):
        """Update the attributes of the class from the given properties dict.

        Args:
            properties (dict): A dictionary of properties.
        """
        self.__dict__.update(properties)

class Parameters:
    """It represents the parameters that define how the data should be processed.

    Attributes:
        shapefile_path (str): The path to the shapefile.
        target_id_field (str): The name of the field that contains the unique
            identifier for each polygon in the shapefile.
        reference_shapefile_path (str): The path to the shapefile that will be 
            used as reference, but not in the actual computation.
        selected_places (list[str] | None): The places to run (their ids, as
            text), or None for every place. Older parameter files don't have it,
            so they run every place.
        climatology_start (str): The start year of the climatology period.
        climatology_end (str): The end year of the climatology period.
        season_start (str): The start month of the monitoring season.
        season_end (str): The end month of the monitoring season.
        cross_years (bool): A boolean indicating whether to use July-June 
            seasons.
        selected_years (list | int): This represents the selected years.
            When it is a list, it is the list of selected years.
            When it is a int, it is the number of similar years.
        forecast_length (int): The length of the forecast period.
        ignore_current_season (bool): A boolean indicating whether to use 
            only the selected years, leaving the current season empty even 
            when there is data for it.
        output_stats (bool): A boolean indicating whether to output the 
            statistical results as CSV.
        output_parameters (bool): A boolean indicating whether to output the 
            parameters used in the computation.
        mapping_attributes (list[str]): A list of attribute names that should 
            be used to generate the QGIS maps.
        open_web_report (bool): A boolean indicating whether to open the web 
            report once the computation is finished.
    """
    def __init__(self) -> None:
        """Constructor.

        Args:
            parameters (dict, optional): A dictionary of parameters. 
                Defaults to {}.
        """
        # input defaults
        self.shapefile_path = ''
        self.target_id_field = ''
        self.reference_shapefile_path = ''
        # every place runs
        self.selected_places: Optional[List[str]] = None
        # climatology defaults
        self.climatology_start: Optional[str] = '1991'
        self.climatology_end: Optional[str] = '2020'
        # monitoring season defaults
        self.season_start: Optional[str] = None
        self.season_end: Optional[str] = None
        self.cross_years = False
        # year selection defaults
        self.selected_years: Optional[Union[list[str], int]] = None
        # analysis defaults
        self.forecast_length = 0
        self.ignore_current_season = False
        # rainy season detection defaults
        self.rainy_season_detection_enabled = True
        self.rainy_season_detection_sos_method = "pct_clim_avg"
        self.rainy_season_detection_sos_first_threshold = 70
        self.rainy_season_detection_sos_second_threshold = 50
        self.rainy_season_detection_sos_fixed_first_threshold = 25
        self.rainy_season_detection_sos_fixed_second_threshold = 20
        # output defaults
        self.output_stats = True
        self.output_parameters = False
        self.mapping_attributes: list[str] = []
        self.open_web_report = True
        # info
        self.version = ""

    def set_parameters(self, parameters={}, **kwargs) -> dict:
        """
        Sets the attributes of the class from the given dictionary and 
        arguments.

        Args:
            parameters (dict, optional): A dictionary of parameters. 
                Defaults to {}.

        Returns:
            dict: The non-attribute parameters that were not set as attributes 
                of this class.
        """
        non_valid_attributes = {}
        all_parameters = {**parameters, **kwargs}
        for key, value in all_parameters.items():
            if hasattr(self, key):
                setattr(self, key, value)
            else:
                non_valid_attributes[key] = value
        return non_valid_attributes
    
    def to_dict(self):
        """converts the object to a dict.

        Returns:
            _type_: the object as a dict.
        """
        return {k: getattr(self, k) for k in dir(self) if not k.startswith('_') and k != 'to_dict'}

def define_seasonal_dict(july_june=False, period_unit_id='Dekad') -> list:
    """Creates a list of seasonal periods.

    Args:
        july_june: A boolean indicating whether the seasons should be defined 
            from July to June. 
            Defaults to False.
        period_unit_id (str, optional): Defines the length of each seasonal 
            period. 
            Defaults to 'Dekad'.

    Returns:
        list: List of seasonal periods
    """
    months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    start = 6 if july_june else 0
    months = months[start:]+months[:start]
    period_unit = yearly_periods[period_unit_id] // 12
    if period_unit == 1: return months
    dekad_strings = [f'{month}-{i+1}' for month in months for i in range(period_unit)]
    return dekad_strings

def get_properties_validated_year_list(dataset_properties: Properties, cross_years=False) -> list:
    """
    This function gets the valid year IDs list from a dataset's properties.

    Args:
        dataset_properties: The dataset's properties object
        cross_years: A boolean indicating whether cross-years are being used.
            Defaults to False.

    Returns:
        list: a list of year IDs.
    """
    if cross_years:
        year_list = get_cross_years(dataset_properties.year_ids)
        if dataset_properties.current_season_length <= (yearly_periods[dataset_properties.period_unit_id] // 2):
            year_list.pop()
    else: year_list = dataset_properties.year_ids
    return year_list

def decompose_timestamp(timestamp: str) -> tuple:
    """
    Extracts the date elements from a given string by slicing it using a 
    regular expression.

    Args:
        timestamp (str): A string representing a column header that contains 
        the timestamp in a specific format.
    Returns:
        tuple: A tuple containing the extracted parts of a timestamp.

    """
    year = n1 = n2 = None
    regular_expression_pattern = r'(\d{4}\.\d{2}\.\d{1,2})|(\d{6})'

    # Search for the first match in the text
    match = re.search(regular_expression_pattern, timestamp)
    if match:
        if match.group(1):  # If the first pattern (YYYY.MM.N, N is the sub-period) matched

            date_str = match.group(1)
            year, n1, n2 = date_str.split('.')
        else:  # If the second pattern (YYYYNN, NN is the sub-period) matched
            date_str = match.group(2)
            year = date_str[:4]
            n1 = date_str[4:]
        return year, n1, n2
    else:
        raise ValueError("No valid date pattern found")


def get_cross_years(years: list[str]) -> list[str]:
    """
    This function gets a list of years and returns a list of strings 
    representing the years with an additional year at the end.

    Args:
        years (list[str]): A list of integers representing the years.

    Returns:
        list[str]: a list of cross-year IDs.
    """
    return [f'{year}-{int(year)+1}' for year in years]

def parse_timestamps(timestamps: list[str]) -> dict:
    """
    This function parses a list of timestamps to get properties of the dataset.

    Args:
        timestamps (list[str]): 
            A list of timestamp string for each column in the dataset. 
            Each string should have a six-digit number that indicates the year 
            and sub-period of the time series data.


    Returns:
        dict: A dictionary with entries as follows:
            'period_unit_id': ID for the period unit, such as 'Dekad' or 
                'Month'.
            'period_length': Number of values in each year.
            'season_quantity': Number of years in the dataset.
            'year_ids': List of years IDs corresponding to the years in the 
                dataset.
            'current_season_index': Index of the current period in the dataset.
            'current_season_key': Year ID for the current season.
            'current_season_length': Number of periods in the current season.
    """
    try: # get matching values of first year
        first_year, _, _ = decompose_timestamp(timestamps[0])
    except ValueError as e:
        if 'No valid date pattern found' in str(e):
            raise(RuntimeError('Each column must contain a datestamp in the form of "YYYY.MM.N" or "YYYYNN".\n'
                           + 'For example, "2019.01.3" or "201903".'))

    # get period length from timestamps by detecting the change in the year by
    # adding the number of sub-periods in a year (12 months, 36 dekads, 72 pentads)
    period_unit_id = None
    period_length = 0
    for p_unit, p_lenght in yearly_periods.items():
        try:
            offset_year, _, _ = decompose_timestamp(timestamps[p_lenght])
        except IndexError as e:
            if 'list index out of range' in str(e):
                raise(RuntimeError('The current table is too short. \nThe table must contain at least a current year and a historical year.'))
        if first_year != offset_year:
            period_unit_id = p_unit
            period_length = p_lenght
            break
    
    # get period properties
    season_quantity = (len(timestamps) - 1) // period_length
    year_ids = [str(y) for y in range(int(first_year), int(first_year)+season_quantity)]
    current_season_index = season_quantity*period_length
    current_season_id, _, _ = decompose_timestamp(timestamps[current_season_index])
    current_season_length = len(timestamps) - current_season_index
    return {
        'period_unit_id': period_unit_id,
        'period_length': period_length,
        'season_quantity': season_quantity,
        'year_ids': year_ids,
        'current_season_index': current_season_index,
        'current_season_id': current_season_id,
        'current_season_length': current_season_length,
    }

def percentiles_from_values(data, values=None) -> np.ndarray:
    """
    Calculate the percentile of each value in the array `data` relative to the 
    values in `values`.

    Parameters:
        data (np.ndarray): The array of values for which the percentiles will 
            be calculated.
        values (np.ndarray, optional): An array of values that define the range 
            of values in `data`. If not provided, `data` is used instead.

    Returns:
        np.ndarray: An array containing the percentile rank of each value in 
            `data`.
    """
    if values is None:
        values = data
    return sp.percentileofscore(data, values, kind='rank')

def operate_each(data, f):
    """Apply the function `f` to each element in the array `data`.

    Parameters:
        data (np.ndarray): The array of values that will be operated on.
        f (function): A function that takes a single argument and returns a 
            value.

    Returns:
        np.ndarray: An array containing the result of applying `f` to each 
            element in `data`.
    """
    return np.array([f(data[:i]) for i in range(1, len(data))])

def operate_column(data, f) -> np.ndarray:
    """Apply the function `f` to each column of the array `data`.

    Parameters:
        data (np.ndarray): The array of values that will be operated on.
        f (function): A function that takes a single argument and returns a 
            value.

    Returns:
        np.ndarray: An array containing the result of applying `f` to each 
            column in `data`.
    """
    return f(data, axis=0)

def percentiles_to_values(data: np.ndarray, percentiles=(3, 6, 11, 21, 31)) -> np.ndarray:
    """
    Calculate the corresponding values in `data` that correspond to the 
    specified percentiles.

    Parameters:
        data (np.ndarray): The array of values that will be used for 
            calculation.
        percentiles (tuple, optional): A tuple containing the percentile ranks 
            that will be used to calculate the corresponding values in `data`. 
            Defaults to (3, 6, 11, 21, 31).

    Returns:
        np.ndarray: An array containing the corresponding values in `data` for 
            the specified percentiles. NaN values when `data` is empty.
    """
    if len(data) == 0:
        return np.full(len(percentiles), np.nan)
    return np.percentile(data, percentiles)

def get_category_probabilities(totals: np.ndarray, terciles) -> list:
    """
    Calculate the share of `totals` below normal, normal and above normal.

    Parameters:
        totals (np.ndarray): The season totals to classify.
        terciles: The 33rd and 67th percentile values that delimit the 
            normal category.

    Returns:
        list: The shares below normal, of normal and above normal, or NaN 
            values when `totals` is empty.
    """
    if len(totals) == 0:
        return [np.nan, np.nan, np.nan]
    return [
        np.count_nonzero(totals < terciles[0]) / len(totals),
        np.count_nonzero((totals >= terciles[0]) & 
                         (totals < terciles[1])) / len(totals),
        np.count_nonzero(totals >= terciles[1]) / len(totals),
    ]

def get_ensemble(fixed_data: np.ndarray, post_data: pd.DataFrame) -> pd.DataFrame:
    """
    Calculate the ensemble of two arrays by cumulatively summing their 
    elements.

    Parameters:
        fixed_data (Series | ndarray): The observed values, from the first 
            column of `post_data`.
        post_data (DataFrame): A DataFrame to be used in the calculation 
            of the ensemble.

    Returns:
        DataFrame: A DataFrame containing the cumulative sum of the elements of 
            `fixed_data` and `post_data`.
    """
    if len(fixed_data) == 0:
        # nothing observed: each row is a scenario by itself
        return post_data.cumsum(axis=1)
    # every row starts with the observed accumulation, then continues with its own values
    fixed_cumsum = np.cumsum(np.asarray(fixed_data))
    post_values = post_data.to_numpy()[:, len(fixed_data):]
    ensemble = np.hstack([np.tile(fixed_cumsum, (len(post_data), 1)), 
                          fixed_cumsum[-1] + np.cumsum(post_values, axis=1)])
    # in row order and not copied, so the rows stay contiguous as before and the means and
    # medians taken over it sum in the same order (identical results)
    return pd.DataFrame(np.ascontiguousarray(ensemble), index=post_data.index, 
                        columns=post_data.columns, copy=False)

def stack_rows(rows: dict) -> pd.DataFrame:
    """
    Stack Series as the rows of a DataFrame.

    Parameters:
        rows (dict): The rows by name. Every Series must have the same index, 
            which becomes the columns; unlike DataFrame.from_dict(), it isn't 
            aligned.

    Returns:
        DataFrame: A DataFrame with a row per item of `rows`.

    Raises:
        ValueError: If `rows` is empty, or a row's index isn't equal to the
            first row's (other labels, order or length).
    """
    if len(rows) == 0:
        raise ValueError("No rows to stack.")
    first_name, first_row = next(iter(rows.items()))
    for name, row in rows.items():
        if not row.index.equals(first_row.index):
            raise ValueError(f"Row '{name}' doesn't have the same index as row '{first_name}'.")
    return pd.DataFrame(np.vstack([row.to_numpy() for row in rows.values()]),
                        index=list(rows), columns=first_row.index)

def apply_to_floats(values, f):
    """
    Apply the function `f` to the float values of `values`, as DataFrame.round()
    rounds them: integer, boolean and text values are left as they are.

    Parameters:
        values (np.ndarray | pd.Series | pd.DataFrame): The values. A DataFrame's
            float columns are operated on together.
        f (function): A function that takes a float array and returns an array
            of the same shape.

    Returns:
        The values of the same kind, with `f` applied to the float values.
    """
    if isinstance(values, pd.DataFrame):
        positions = [i for i, dtype in enumerate(values.dtypes) if pd.api.types.is_float_dtype(dtype)]
        if not positions:
            return values
        result = values.copy()
        result.iloc[:, positions] = f(values.iloc[:, positions].to_numpy(dtype=float))
        return result
    if isinstance(values, pd.Series):
        if not pd.api.types.is_float_dtype(values.dtype):
            return values
        return pd.Series(f(values.to_numpy()), index=values.index, name=values.name)
    if isinstance(values, np.ndarray) and values.dtype.kind == 'f':
        return f(values)
    return values

def round_half_away(values, decimals: int = 0):
    """
    Round to `decimals` decimals with a half away from zero (2.5 → 3, -2.5 → -3),
    as the web report shows numbers. NumPy and pandas round a half to the even
    number (banker's rounding, 2.5 → 2), which keeps sums of rounded numbers
    from drifting up; use this only for final numbers that are shown, never on
    values that are still added up or computed with. A float error below a millionth of the last decimal is
    dropped first, so a sum that comes out as 122.49999999999999 rounds as 122.5.

    Parameters:
        values (np.ndarray | pd.Series | pd.DataFrame): The values; only the
            float ones are rounded (see apply_to_floats()).
        decimals (int, optional): The number of decimals. Defaults to 0.

    Returns:
        The rounded values, of the same kind.
    """
    scale = 10.0 ** decimals
    def round_array(array: np.ndarray) -> np.ndarray:
        scaled = np.round(array * scale, 6)
        return np.copysign(np.floor(np.abs(scaled) + 0.5), scaled) / scale
    return apply_to_floats(values, round_array)


def slice_by_element(_list: list, start, end=None) -> list:
    """Slice a list by the position of a given element.

    Parameters:
        _list (list): The list to be sliced.
        start (object): The element that will define the starting point of the 
            slice.
        end (object, optional): The element that will define the ending point 
            of the slice. If not provided, the slice will extend to the end of 
            the list.

    Returns:
        list: A sliced version of `_list` from `start` to `end`.
    """
    start_index = _list.index(start)

    if end is not None:
        end_index = _list.index(end) + 1

    sliced_list = _list[start_index:end_index]

    return sliced_list

def get_key_by_value(dictionary: dict, value) -> str:
    """Get the key corresponding to a given value in a dictionary.

    Parameters:
        dictionary (dict): The dictionary to search in.
        value: The value to search for.

    Returns:
        str: The key corresponding to `value` in `dictionary`, or None if no 
        key corresponds to `value` in `dictionary`.
    """
    return next((k for k, v in dictionary.items() if v == value), None)

def get_similar_years(reference_year: np.ndarray, year_df: pd.DataFrame) -> list[str]:
    """
    Get the ranked year ids based on similarity to the reference year, using 
    criteria such as difference of raw and accumulation curves, total 
    accumulation comparison. The final ranking is the sum of all previous 
    rankings.

    Args:
        reference_year (ndarray): A 1D numpy array representing the values for 
            a specific reference year.
        year_df (DataFrame): A pandas DataFrame with columns containing the 
            time series data for each year. The index will be treated as the ID of 
            the years in ascending order.

    Returns:
        list[str]: A list containing the IDs of the most similar years based on 
            certain criteria.
    """
    year_ids = list(year_df.index)
    year_values = year_df.to_numpy()[:, :reference_year.size]
    current_year_accumulation = np.cumsum(reference_year)
    accumulations = np.cumsum(year_values, axis=1)
    curve_diff_rankings = np.argsort(np.sum((year_values - reference_year) ** 2, axis=1))
    accumulation_curve_rankings = np.argsort(np.sum((accumulations - current_year_accumulation) ** 2, axis=1))
    season_total_rankings = np.argsort((accumulations[:, -1] - current_year_accumulation[-1]) ** 2)
    sum_of_rankings = curve_diff_rankings + accumulation_curve_rankings + season_total_rankings
    ranked_indexes = np.argsort(sum_of_rankings)
    ranked_year_ids = [year_ids[i] for i in ranked_indexes]
    return ranked_year_ids

def get_default_parameters_from_properties(properties: Properties, keys: str = None) -> dict:
    """
    Returns a dictionary of default parameters based on the given properties.

    The returned dictionary contains the default values for 'climatology_start',
    'climatology_end', and 'selected_years' keys. If specific keys are provided,
    only those will be included in the output dictionary.

    Args:
        properties (Properties): An object containing properties.
        keys (str, optional): A list of specific keys to include in the output
            dictionary. Defaults to None.

    Returns:
        dict: A dictionary of default parameters with the specified keys.
    """
    if keys is None:
        keys = ['climatology_start', 'climatology_end', 'selected_years']
    defaults = {
        'climatology_start': properties.year_ids[0],
        'climatology_end': properties.year_ids[-1],
        'selected_years': properties.year_ids,
    }
    return dict(map(lambda k: (k, defaults[k]), keys))

def startswith_substring(string_list: list[str], target_string: str):
    """
    Check if any string in the given list starts with the specified target 
    substring.

    Args:
        string_list (list): A list of strings to search through.
        target_string (str): The substring to search for.

    Returns:
        bool: True if any string in the list contains the target substring, 
            False otherwise.
    """
    return any(s.startswith(target_string) for s in string_list)

def get_sos_fixed(year_data: pd.Series, first_value, second_value):
    """
    Determines the index at which a rainy season have started based on the 
    given data of a year and fixed threshold values.
    
    Args:
        year_data (pd.Series | np.ndarray): The numerical data of the year.
        first_value (int, optional): The first threshold value for determining 
            the possible start of a season.
        second_value (int, optional): The second threshold value for confirming 
            the start of a season.
    
    Returns:
        tuple: A tuple containing two elements:
            - int: The index at which the season might have started, or NaN if 
                no such index is found.
            - bool: True if the season meets both conditions to start, 
                False otherwise.
            - str: A string indicating the class of the start.
                Possible values are STARTED_STR, POSSIBLE_START_STR, 
                and NO_START_STR.
    """
    # dq numbers: candidate_p, subsequent_p1, subsequent_p2
    dq = deque(maxlen=3) # when `dq` is full, drops elements on a FIFO manner
    last_candidate = None
    def candidate_condition(dq): 
        return ((len(dq) > 1 and dq[0] >= first_value and round(dq[1]) > 0) 
                or (len(dq) == 1 and dq[0] >= first_value))
    def confirming_condition(dq): 
        return dq[1] + dq[2] >= second_value
    
    for i, value in enumerate(year_data): # check year data for SOS or candidates
        dq.append(value)
        if len(dq) < 3: continue # avoid out of bounds
        if candidate_condition(dq):
            if last_candidate is None: last_candidate = i - 2 
            if confirming_condition(dq):
                return i - 2, True, STARTED_STR

    if last_candidate is not None: 
        return last_candidate, False, POSSIBLE_START_STR
    while len(dq) >= 1: # check remaining values in `dq` for candidates
        if candidate_condition(dq):
            return len(year_data) - len(dq), False, POSSIBLE_START_STR
        dq.popleft()
    return np.nan, False, NO_START_STR

def get_sos_pct_clim_avg(year_data: pd.Series, clim_avg: pd.Series, first_value, second_value,
                         fixed_first_value=25, fixed_second_value=20):
    """
    Determines the index at which a rainy season have started based on the 
    given data of a year, using proportions between the current year and 
    the climatology average.
    
    Args:
        year_data (pd.Series | np.ndarray): The numerical data of the year.
        first_value (int, optional): Percentage of climatology average period.
        second_value (int, optional): Percentage of climatology average's 
            second subsequent period.
        fixed_first_value (int, optional): The fallback's first threshold 
            value, as in get_sos_fixed().
        fixed_second_value (int, optional): The fallback's second threshold 
            value, as in get_sos_fixed().
    
    Returns:
        tuple: A tuple containing three elements:
            - int: The index at which the season might have started, or NaN if 
                no such index is found.
            - bool: True if the season meets both conditions to start, 
                False otherwise.
            - str: A string indicating the class of the start.
                Possible values are STARTED_STR, POSSIBLE_START_STR, 
                and NO_START_STR.
    """
    # dq numbers: candidate_p, subsequent_p1, subsequent_p2
    # dq_c numbers: candidate_avg_p, subsequent_avg_p1, subsequent_avg_p2
    dq, dq_c = deque(maxlen=3), deque(maxlen=3) # when `dq` is full, drops elements on a FIFO manner
    last_candidate = None
    def candidate_condition(dq, dq_c): 
        return ((len(dq) > 1 and ((dq[0]/dq_c[0])*100 >= first_value) and round(dq[1]) > 0) 
                or (len(dq) == 1 and ((dq[0]/dq_c[0])*100 >= first_value)))
    def confirming_condition(dq, dq_c): 
        return (((dq[1] + dq[2])/dq_c[2])*100 >= second_value)
    def fallback_candidate_condition(dq):
        return ((len(dq) > 1 and dq[0] >= fixed_first_value and round(dq[1]) > 0) 
                or (len(dq) == 1 and dq[0] >= fixed_first_value))
    def fallback_confirming_condition(dq):
        return (dq[1] + dq[2] >= fixed_second_value)
    
    year_data, clim_avg = np.asarray(year_data), np.asarray(clim_avg) # plain arrays read faster in the loop
    for i in range(len(year_data)): # check year data for SOS or candidates
        dq.append(year_data[i]); dq_c.append(clim_avg[i])
        if len(dq) < 3: continue # avoid out of bounds
        if candidate_condition(dq, dq_c):
            if last_candidate is None: last_candidate = i - 2 
            if confirming_condition(dq, dq_c):
                return i - 2, True, STARTED_STR
        elif fallback_candidate_condition(dq):
            if last_candidate is None: last_candidate = i - 2 
            if fallback_confirming_condition(dq):
                return i - 2, True, STARTED_STR

    if last_candidate is not None: 
        return last_candidate, False, POSSIBLE_START_STR
    while (len(dq) >= 1 and len(dq_c) >= 1): # check remaining values in deques for candidate
        if candidate_condition(dq, dq_c) or fallback_candidate_condition(dq):
            return len(year_data) - len(dq), False, POSSIBLE_START_STR
        dq.popleft(); dq_c.popleft()
    return np.nan, False, NO_START_STR

# def get_sos_pct_difference(year_data: pd.Series, first_value, second_value):
#     """
#     Determines the index at which a rainy season have started based on the 
#     given data of a year, using ratios of change and proportions between 
#     periods.
    
#     Args:
#         year_data (pd.Series): A pandas Series containing numerical data of the 
#             year.
#         first_value (int, optional): Percentage of change relative to the 
#             previous period.
#         second_value (int, optional): Percentage rain relative to the candidate 
#             period.
    
#     Returns:
#         tuple: A tuple containing three elements:
#             - int: The index at which the season might have started, or NaN if 
#                 no such index is found.
#             - bool: True if the season meets both conditions to start, 
#                 False otherwise.
#             - str: A string indicating the class of the start.
#                 Possible values are STARTED_STR, POSSIBLE_START_STR, 
#                 and NO_START_STR.
#     """
#     # dq numbers: previous_p, candidate_p, subsequent_p1, subsequent_p2
#     dq = deque(maxlen=4) # when `dq` is full, drops elements on a FIFO manner
#     last_candidate = None
#     def candidate_condition(dq): 
#         return ((dq[1] - dq[0]) / dq[0] >= 1 + (first_value / 100)) and round(dq[1]) > 0
#     def confirming_condition(dq): 
#         return ((dq[3] + dq[2]) / dq[1] >= 1 + (second_value / 100))
    
#     for i in range(len(year_data)): # check year data for SOS or candidates
#         dq.append(year_data[i])
#         if len(dq) < 4: continue # avoid out of bounds
#         if candidate_condition(dq): 
#             if last_candidate is None: last_candidate = i - 2
#             if confirming_condition(dq):
#                 return i - 2, True, STARTED_STR
            
#     if last_candidate is not None: 
#         return last_candidate, False, POSSIBLE_START_STR
#     while len(dq) >= 2: # check remaining values in `dq` for candidate
#         if candidate_condition(dq):
#             return len(year_data) - len(dq) + 1, False, POSSIBLE_START_STR
#         dq.popleft()
#     return np.nan, False, NO_START_STR

def get_start_of_season(data: pd.Series, clim_avg: pd.Series, historical_years: pd.DataFrame, parameters: Parameters, properties: Properties):
    sos_parameters = {
        "method": parameters.rainy_season_detection_sos_method,
        "first_threshold": parameters.rainy_season_detection_sos_first_threshold,
        "second_threshold": parameters.rainy_season_detection_sos_second_threshold,
        "fixed_first_threshold": parameters.rainy_season_detection_sos_fixed_first_threshold,
        "fixed_second_threshold": parameters.rainy_season_detection_sos_fixed_second_threshold,
    }
    # the last start written as a period: the legend's last color (see SOS_START_COLORS, after its
    # "No Start" and "Possible Start"); a later one is written "≥" it. A start at the monitoring
    # season's first period is written "≤" it: the detection doesn't look before the monitoring
    # season, so the rain may have started earlier
    indexof_sos_axis_end = min(len(SOS_START_COLORS) - 3 + properties.season_start_index, 
                               properties.season_end_index)
    def get_sos_class(sos_index):
        if sos_index == properties.season_start_index:
            return f'≤{properties.sub_season_ids[sos_index]}'
        elif ((sos_index < indexof_sos_axis_end)):
            return properties.sub_season_ids[sos_index]
        elif sos_index >= indexof_sos_axis_end:
            return f'≥{properties.sub_season_ids[indexof_sos_axis_end]}'

    # detect by method, with the same thresholds for the current season and the past years
    if sos_parameters["method"] is None:
        raise ValueError("SOS method not specified")
    elif sos_parameters["method"] == "fixed":
        def detect(series):
            return get_sos_fixed(series, sos_parameters['first_threshold'], sos_parameters['second_threshold'])
    elif sos_parameters["method"] == "pct_clim_avg":
        def detect(series):
            return get_sos_pct_clim_avg(series, clim_avg, sos_parameters['first_threshold'], sos_parameters['second_threshold'],
                                        sos_parameters['fixed_first_threshold'], sos_parameters['fixed_second_threshold'])
    else:
        raise ValueError(f"Unknown SOS method: {sos_parameters['method']}")
    current_sos = detect(data)
    historical_sos = pd.DataFrame([detect(year) for year in historical_years.to_numpy()], 
                                  index=historical_years.index, columns=['index', 'has_started', 'start_class'])
    historical_sos_started = historical_sos[historical_sos['has_started'].astype(bool)]['index'] # bool even without years

    # get sos individual variables
    sos_index_current, started_current, sos_class_current = current_sos
    sos_index_current += properties.season_start_index

    # the median of the years that started; the lower middle one, so it's an actual period
    historical_sos_median = historical_sos_started.astype(float).quantile(0.5, interpolation='lower')
    if not np.isnan(historical_sos_median):
        sos = int(historical_sos_median) + properties.season_start_index
    else:
        sos = np.nan

    # set SOS avg. class
    sos_class_avg = get_sos_class(sos)

    # set SOS of current year class
    if sos_class_current == STARTED_STR:
        sos_class_current = get_sos_class(sos_index_current)

    # set sos anomaly
    sos_anomaly = sos_index_current - sos
    sos_anomaly_class = sos_anomaly_label(sos_anomaly, properties.period_unit_id)

    result = {
            'Start of Season Raw': sos_index_current,
            'Start of Season': sos_class_current,
            'Start of Season of Avg. Raw': sos,
            'Start of Season of Avg.': sos_class_avg,
            'Start of Season Anomaly Raw': sos_anomaly,
            'Start of Season Anomaly': sos_anomaly_class,
    }
    if len(data) == 0:
        # without current season data only the start of season of the average is defined
        result.update({key: np.nan for key in ['Start of Season Raw', 'Start of Season', 
                                               'Start of Season Anomaly Raw', 'Start of Season Anomaly']})
    return result