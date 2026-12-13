# /// script
# requires-python = ">=3.13,<3.14"
# dependencies = ["numpy==2.4.4", "pydantic==2.12.5", "numpydantic==2.0.0"]
# ///
"""Export only the ROV defaults that affect the simulated controller."""
import json
from pathlib import Path
import sys
from types import ModuleType

# Load the config model without importing the Pi service and hardware drivers.
firmware = Path(__file__).resolve().parents[2] / "firmware"
package = ModuleType("rov_firmware")
package.__path__ = [str(firmware / "src/rov_firmware")]
sys.modules["rov_firmware"] = package
from rov_firmware.models.config import RovConfig

fields = {
    "thruster_pin_setup", "thruster_allocation", "nullspace_vectors",
    "regulator", "direction_coefficients", "power", "smoothing_factor", "fluid_type",
}
config = RovConfig().model_dump(by_alias=True, mode="json", include=fields)
print(json.dumps(config, indent=2))
