# ASTRASCOPE AI — Technology Stack

## Frontend

- **React (`^18.3.1`) & TypeScript (`^5.6.3`)**: Selected React 18.3 for broad ecosystem compatibility with React Three Fiber v8, `react-plotly.js`, `recharts`, and `deck.gl`.
- **Vite (`^5.4.11`) & Tailwind CSS (`^3.4.15`)**: Fast bundling and custom deep-space dark theme.
- **CesiumJS (`^1.123.0`) + `vite-plugin-static-copy`**: Powers the Interactive 3D Earth and Satellite Orbit visualizations. Static Cesium assets (`Workers`, `Assets`, `Widgets`, `ThirdParty`) are copied to `/cesiumStatic/` at build and dev time.
- **Three.js (`^0.170.0`), `@react-three/fiber` (`^8.17.10`), `@react-three/drei` (`^9.117.3`)**: Powers the 3D Celestial Explorer and Atmospheric Visualization.
- **deck.gl (`^9.0.35`)**: WebGL spatial overlay (`ScatterplotLayer`) in the Planetary Intelligence view.
- **Plotly.js (`^2.35.2`) & Recharts (`^2.13.3`)**: Scientific scatter/log plots and atmospheric profile charts.
- **Vitest (`^2.1.6`) & React Testing Library**: Frontend component testing.

## Backend

- **Python 3.12.10**: Selected over Python 3.15 for full prebuilt wheel compatibility across PyTorch, scikit-learn, and XGBoost on Windows.
- **FastAPI & Uvicorn**: Async-capable REST and WebSocket API framework.
- **SQLAlchemy 2.x & SQLite**: Relational metadata store for datasets, models, experiments, predictions, and simulation configurations.
- **Pydantic v2 & pydantic-settings**: Schema validation and `.env` configuration.
- **NumPy, Pandas, PyTorch, scikit-learn, XGBoost**: Scientific computing and ML/DL foundation for Phase 2 pipelines.
- **pytest & httpx**: Backend API and WebSocket test suite.
