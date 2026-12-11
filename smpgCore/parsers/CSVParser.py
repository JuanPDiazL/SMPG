import numpy as np
import pandas as pd

# How many places, and periods of each, the invalid values' error lists (see invalid_values_message())
MAX_LISTED_PLACES = 10
MAX_LISTED_PERIODS = 5

def parse_csv(filename:str):
    """Parse a CSV file into a pandas DataFrame and metadata.

    Parameters:
        filename (str): The path to the CSV file to be parsed.

    Returns:
        df (pd.DataFrame): A DataFrame containing the parsed data.
        timestamps (list[str]): A list of column names representing time stamps.
        has_duplicates (bool): Whether the resulting DataFrame contains duplicate rows.
    """
    df = pd.read_csv(filename, header=0, index_col=0)
    
    # detect invalid cells: a column with any non-numeric cell isn't read as numbers
    if not all(pd.api.types.is_numeric_dtype(dtype) for dtype in df.dtypes):
        raise ValueError('The CSV file contains invalid data.')
    # every value must be a rainfall: not empty (NaN), not negative (e.g. -999 for missing
    # data) and not infinite. One comparison finds them all, as NaN compares as False
    values = df.to_numpy()
    with np.errstate(invalid='ignore'):
        invalid = ~((values >= 0) & (values < np.inf))
    if invalid.any():
        raise ValueError(invalid_values_message(df, invalid))

    has_duplicates = not df.index.is_unique
    df = df.groupby(level=0).first() # Remove duplicate rows
    timestamps = df.columns.to_list()
    return df, timestamps, has_duplicates

def invalid_values_message(df: pd.DataFrame, invalid: np.ndarray) -> str:
    """Returns the error for a dataset with invalid values: how many, and where.

    Parameters:
        df (pd.DataFrame): The dataset.
        invalid (np.ndarray): True where a value of `df` is invalid (see parse_csv()).

    Returns:
        str: The message, listing up to MAX_LISTED_PLACES places and MAX_LISTED_PERIODS
            periods of each.
    """
    lines = [f'The CSV file has {int(invalid.sum())} invalid value(s): empty, negative (e.g. -999 or '
             '-9999 used for missing data) or infinite. The SMPG needs every value: fill them in, '
             'or remove those places.']
    rows = np.flatnonzero(invalid.any(axis=1))
    for row in rows[:MAX_LISTED_PLACES]:
        columns = np.flatnonzero(invalid[row])
        periods = ', '.join(str(df.columns[column]) for column in columns[:MAX_LISTED_PERIODS])
        more = f' and {len(columns) - MAX_LISTED_PERIODS} more' if len(columns) > MAX_LISTED_PERIODS else ''
        lines.append(f'  {df.index[row]}: {periods}{more}')
    if len(rows) > MAX_LISTED_PLACES:
        lines.append(f'  … and {len(rows) - MAX_LISTED_PLACES} more places.')
    return '\n'.join(lines)
