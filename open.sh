#!/bin/bash
cd /root/amizu/app; exact close >/dev/null 2>&1; exact open "${1:-/}" 2>&1 | head -${2:-4} | cut -c1-300
