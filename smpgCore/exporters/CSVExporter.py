import os
import pandas as pd
from ..structures import Dataset
from ..utils import round_half_away

def export_to_csv_files(destination_path, dataset: Dataset, subFolderName='Statistics'):
    """
    Exports the statistical and summary data for a dataset to CSV files in a 
    specified folder.

    Args:
        destination_path (str): The path to the folder where the CSV files will 
            be saved.
        dataset (Dataset): The dataset whose data will be exported.
        subFolderName (str, optional): The name of the subfolder where the CSV 
            files will be saved. Defaults to 'Statistics'.

    Returns:
        str: the path to the selected years summary file.
    """
    filename_suffix = f' [{dataset.name}] [dek{dataset.properties.current_season_id}{dataset.properties.current_season_length}]'
    if dataset.parameters.ignore_current_season:
        filename_suffix = f' [{dataset.name}] [only selected years]'
    stats_subfolder_path = os.path.join(destination_path, subFolderName)
    os.makedirs(stats_subfolder_path, exist_ok=True)
    climatology_stats = []
    selected_years_stats = []
    general_stats = []
    similar_seasons = []
    for place in dataset.places.values():
        climatology_stats.append(pd.Series(place.seasonal_general_stats, name=place.id))
        selected_years_stats.append(pd.Series(place.selected_seasons_general_stats, name=place.id))
        general_stats.append(pd.Series(place.place_general_stats, name=place.id))
        similar_seasons.append(place.similar_seasons)

    data_path_relation = {
        'climatology_stats': [climatology_stats, f'{stats_subfolder_path}/climatology_stats{filename_suffix}.csv'],
        'selected_years_stats': [selected_years_stats, f'{stats_subfolder_path}/selected_years_stats{filename_suffix}.csv'],
        'general_stats': [general_stats, f'{stats_subfolder_path}/general_stats{filename_suffix}.csv'],
    }

    for series_list, path in data_path_relation.values():
        # not DataFrame.round() or np.round(): they round a half to the even number (banker's
        # rounding, 86.5 → 86), which only helps when rounded numbers are added up (its halves
        # don't all go up, so sums don't drift). These are final numbers, only shown, so they round
        # a half away from zero (87), as people expect and as the web report does; these files feed
        # the QGIS layers, so the same rule keeps both showing the same whole numbers
        round_half_away(pd.DataFrame(series_list)).to_csv(path, encoding='utf-8')
    pd.DataFrame(similar_seasons, index=list(dataset.places.keys())).to_csv(f'{stats_subfolder_path}/similar_seasons{filename_suffix}.csv')

    # return path to selected years summary table
    return data_path_relation