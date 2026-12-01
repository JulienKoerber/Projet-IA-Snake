import sys
import os

project_home = '/home/mariusklz/Projet-IA-Snake'
if project_home not in sys.path:
    sys.path.insert(0, project_home)

# Import de l'application Flask
from app import app as application
