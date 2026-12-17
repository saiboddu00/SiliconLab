FROM openroad/orfs:latest

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/OpenROAD-flow-scripts/tools/install/OpenROAD/bin:/OpenROAD-flow-scripts/tools/install/yosys/bin:/opt/orfs-python/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" \
    SILICONLAB_PDK_DIR="/OpenROAD-flow-scripts/flow/platforms/nangate45" \
    EDA_MAX_CONCURRENCY="4" \
    EDA_RATE_LIMIT="30"

# Install open-source HDL simulators, KLayout viewer/CLI, Tcl, and C/C++ compilers, then purge caches
RUN apt-get update && apt-get install -y --no-install-recommends \
    iverilog \
    verilator \
    ghdl \
    klayout \
    tcl \
    gcc \
    g++ \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/* /var/cache/apt/archives/* /tmp/*

# Provide `sta` wrapper backed by OpenROAD's built-in OpenSTA engine
RUN printf '#!/usr/bin/env bash\nexec /OpenROAD-flow-scripts/tools/install/OpenROAD/bin/openroad -no_init "$@"\n' > /usr/local/bin/sta \
    && chmod +x /usr/local/bin/sta

# Create isolated non-root worker user
RUN /usr/sbin/useradd -m -u 10001 siliconworker
WORKDIR /srv/worker

COPY requirements.txt .
RUN /opt/orfs-python/bin/pip install --no-cache-dir -r requirements.txt \
    && rm -rf /root/.cache

COPY app ./app
RUN chown -R siliconworker:siliconworker /srv/worker

USER siliconworker
EXPOSE 8000
CMD ["sh", "-c", "/opt/orfs-python/bin/uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1 --limit-concurrency 8"]
