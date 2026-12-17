# Windows Installation Guide for Optional External EDA & Compiler Tools

SiliconLab already runs **YoWASP Yosys (real WebAssembly RTL synthesis)**, **educational Verilog simulation**, **Tcl subset**, **SDC parsing**, **Liberty path timing**, **VCD waveform viewing**, and **Calma GDSII binary generation** out of the box with zero extra Windows installs.

To unlock native **Icarus Verilog (`iverilog`), Verilator, GHDL, OpenSTA, OpenROAD, GCC/G++, and full `tclsh`** execution in the isolated backend worker, follow the exact steps below.

---

## Option A (Recommended): Docker Desktop + WSL2

1. **Enable WSL2** (Run PowerShell as Administrator):
   ```powershell
   wsl --install -d Ubuntu
   ```
   Restart Windows if prompted.

2. **Install Docker Desktop for Windows** via `winget`:
   ```powershell
   winget install -e --id Docker.DockerDesktop
   ```
   Launch Docker Desktop and verify in **Settings → General** that *"Use the WSL 2 based engine"* is checked.

3. **Start the SiliconLab Isolated Backend**:
   ```powershell
   cd "c:\Users\SAI KUMAR\Desktop\VLSI PROJECT"
   copy .env.example .env
   docker compose up --build -d
   ```

4. **Verify Backend Health**:
   Open `http://localhost:8000/health` or click **Check OpenSTA Backend** inside SiliconLab.

---

## Option B: Native Windows / WSL2 Open-Source EDA Tools

Inside **Ubuntu (WSL2)**, install the open-source simulation & synthesis tools:
```bash
sudo apt update
sudo apt install -y iverilog verilator ghdl yosys tcl gcc g++ python3
```

For **OpenROAD & OpenSTA** (sign-off timing and physical PnR):
1. Use the official OpenROAD Docker container (`openroad/flow-ubuntu22.04-builder` or `openroad/orfs`), or build from source in WSL2:
   ```bash
   git clone --recursive https://github.com/The-OpenROAD-Project/OpenROAD.git
   cd OpenROAD
   sudo ./etc/DependencyInstaller.sh
   ./etc/Build.sh
   ```
2. For viewing downloaded `.gds` layout files locally on Windows, install **KLayout**:
   ```powershell
   winget install -e --id KLayout.KLayout
   ```

---

## PDK & Standard Cell Library Configuration
SiliconLab ships with an educational 45nm-class open standard cell library in `pdk/edu_45nm/`:
- `pdk/edu_45nm/edu_45nm.lib` (Liberty timing & area)
- `pdk/edu_45nm/edu_45nm.lef` (Physical cell & metal1/2/3 abstracts)
- `pdk/edu_45nm/edu_cells_map.v` (Yosys gate-level techmap)

To use **SkyWater Sky130 PDK** with OpenROAD in WSL2/Docker, run OpenLane's `volare` PDK manager:
```bash
pip install volare
volare enable --pdk sky130
```
