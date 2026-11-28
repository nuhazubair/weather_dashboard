import os
import requests
from flask import Flask, jsonify, render_template, request
from dotenv import load_dotenv

load_dotenv()  # reads the .env file
API_KEY = os.getenv("OPENWEATHER_API_KEY")
BASE = "https://api.openweathermap.org/data/2.5"

app = Flask(__name__)

@app.route("/")
def home():
    return render_template("index.html")

@app.route("/api/weather")
def weather():
    city = request.args.get("city", "").strip()
    if not city:
        return jsonify({"error": "Please enter a city"}), 400

    params = {"q": city, "appid": API_KEY, "units": "metric"}
    current = requests.get(f"{BASE}/weather", params=params, timeout=10)
    if current.status_code != 200:
        return jsonify({"error": "City not found"}), 404
    forecast = requests.get(f"{BASE}/forecast", params=params, timeout=10)

    return jsonify({"current": current.json(), "forecast": forecast.json()})

if __name__ == "__main__":
    app.run(debug=True)