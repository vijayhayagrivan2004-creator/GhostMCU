#include <cstdint>
#include <fstream>
#include <iostream>
#include <map>
#include <sstream>
#include <string>
#include <vector>

enum class SystemState { NORMAL, WARNING, FAULT_SAFE };
enum class FaultType { NONE, SENSOR_OUT_OF_RANGE, UART_COMM_LOSS, WATCHDOG_TIMEOUT };

struct DiagnosticEntry {
    uint32_t tick_ms;
    std::string peripheral;
    std::string fault_code;
    std::string message;
    std::string state;
    bool fail_safe_active;
};

class FaultSimulator {
public:
    SystemState state = SystemState::NORMAL;
    FaultType active_fault = FaultType::NONE;
    uint8_t gpio_port = 0x01;
    uint16_t adc_raw = 1400;
    bool uart_link_up = true;
    uint32_t timer_ms = 0;
    bool interrupt_flag = false;
    std::vector<DiagnosticEntry> logs;

    static std::string stateToStr(SystemState s) {
        if (s == SystemState::NORMAL) return "NORMAL";
        if (s == SystemState::WARNING) return "WARNING";
        return "FAULT_SAFE";
    }

    static std::string faultToStr(FaultType f) {
        if (f == FaultType::SENSOR_OUT_OF_RANGE) return "SENSOR_OUT_OF_RANGE";
        if (f == FaultType::UART_COMM_LOSS) return "UART_COMM_LOSS";
        if (f == FaultType::WATCHDOG_TIMEOUT) return "WATCHDOG_TIMEOUT";
        return "NONE";
    }

    void run(const std::string& scenario, uint32_t fault_tick, uint16_t custom_adc) {
        state = SystemState::NORMAL;
        active_fault = FaultType::NONE;
        gpio_port = 0x01;
        adc_raw = 1400;
        uart_link_up = true;
        timer_ms = 0;
        interrupt_flag = false;
        logs.clear();

        for (uint32_t tick = 1; tick <= 6; ++tick) {
            timer_ms += 100;

            if (tick == fault_tick) {
                if (scenario == "SENSOR_FAIL") {
                    adc_raw = custom_adc;
                    interrupt_flag = true;
                } else if (scenario == "COMM_LOSS") {
                    uart_link_up = false;
                    interrupt_flag = true;
                }
            }

            if (adc_raw > 4095) {
                state = SystemState::FAULT_SAFE;
                active_fault = FaultType::SENSOR_OUT_OF_RANGE;
                gpio_port = 0x00;
                interrupt_flag = true;
                logs.push_back({timer_ms, "ADC", "SENSOR_OUT_OF_RANGE",
                                "ADC out of range -> Fail-safe GPIO=0x00", "FAULT_SAFE", true});
            } else if (!uart_link_up) {
                state = SystemState::FAULT_SAFE;
                active_fault = FaultType::UART_COMM_LOSS;
                gpio_port = 0x00;
                interrupt_flag = true;
                logs.push_back({timer_ms, "UART", "UART_COMM_LOSS",
                                "UART communication lost -> Fail-safe GPIO=0x00", "FAULT_SAFE", true});
            } else {
                float temp_c = (static_cast<float>(adc_raw) / 4095.0f) * 100.0f;
                state = (temp_c >= 65.0f) ? SystemState::WARNING : SystemState::NORMAL;
                logs.push_back({timer_ms, "GPIO/ADC/UART", "NONE",
                                "Tick OK | Temp=" + std::to_string(static_cast<int>(temp_c)) + "C",
                                stateToStr(state), false});
            }
        }
    }

    std::string toJson(const std::string& scenario) const {
        std::ostringstream out;
        out << "{\n"
            << "  \"scenario\": \"" << scenario << "\",\n"
            << "  \"final_state\": \"" << stateToStr(state) << "\",\n"
            << "  \"active_fault\": \"" << faultToStr(active_fault) << "\",\n"
            << "  \"gpio_port\": " << static_cast<int>(gpio_port) << ",\n"
            << "  \"adc_raw\": " << adc_raw << ",\n"
            << "  \"uart_link_up\": " << (uart_link_up ? "true" : "false") << ",\n"
            << "  \"diagnostics\": [\n";
        for (size_t i = 0; i < logs.size(); ++i) {
            const auto& d = logs[i];
            out << "    {\"tick_ms\": " << d.tick_ms
                << ", \"peripheral\": \"" << d.peripheral
                << "\", \"fault_code\": \"" << d.fault_code
                << "\", \"state\": \"" << d.state
                << "\", \"fail_safe\": " << (d.fail_safe_active ? "true" : "false")
                << ", \"message\": \"" << d.message << "\"}"
                << (i + 1 < logs.size() ? "," : "") << "\n";
        }
        out << "  ]\n}\n";
        return out.str();
    }
};

int main(int argc, char* argv[]) {
    std::string scenario = (argc > 1) ? argv[1] : "NORMAL";
    uint32_t fault_tick = (argc > 2) ? static_cast<uint32_t>(std::stoul(argv[2])) : 3;
    uint16_t custom_adc = (argc > 3) ? static_cast<uint16_t>(std::stoul(argv[3])) : 9999;

    FaultSimulator sim;
    sim.run(scenario, fault_tick, custom_adc);
    std::string json_out = sim.toJson(scenario);

    std::ofstream out_file("../logs/latest_diag.json");
    if (out_file.is_open()) out_file << json_out;

    std::cout << json_out;
    return 0;
}
