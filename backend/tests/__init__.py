# Test package initialization
import sys
import os

# Insert backend directory in sys.path to run pytest out-of-the-box
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
