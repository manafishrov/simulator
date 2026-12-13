import json
from pathlib import Path
import sys
from types import ModuleType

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
