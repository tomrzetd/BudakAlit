#pragma once
/* Raspberry Pi Pico RP2040 (not Pico W onboard LED). No pins enabled by default.
 * For a current-limited external LED on GP15, explicitly set BA_GPIO_MASK (1u<<15).
 * Enable buses independently ONLY after checking 3.3 V wiring and pin ownership.
 */
#define BA_GPIO_MASK 0u
#define BA_ENABLE_I2C 0
#define BA_ENABLE_SPI 0
