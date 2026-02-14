#!/bin/bash
set -euo pipefail

echo "Stopping and disabling systemd-resolved..."
sudo systemctl stop systemd-resolved
sudo systemctl disable systemd-resolved

echo "Configuring /etc/resolv.conf..."
sudo rm -f /etc/resolv.conf
echo "nameserver 127.0.0.1" | sudo tee /etc/resolv.conf > /dev/null

echo "Done. Now run: docker compose up -d"
