"""Validate every immutable local snapshot, using the unchanged Library tool."""
import json
from pathlib import Path
from data_library import Library
from library_archive import hydrate
from metadata_archive import hydrate as hydrate_metadata

if __name__=='__main__':
    hydrate_metadata()
    hydrate()
    print(json.dumps(Library(Path(__file__).resolve().parent/'library').validate()))
