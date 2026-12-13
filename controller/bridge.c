// Browser adapter for the unmodified Pico controller. Each WebAssembly
// instance owns one vehicle. No USB, hardware or transport code is linked.
#include "control/controller.h"
#include <string.h>

static control_state_t state;
static control_output_t output;
static float direction[8];
static float demand[6];

static const float allocation[8][8] = {
    { 1,  1, 0,  0, -1,  0, 0, 0},
    { 1, -1, 0,  0,  1,  0, 0, 0},
    { 0,  0, 1,  1,  0,  1, 0, 0},
    { 0,  0, 1,  1,  0, -1, 0, 0},
    { 0,  0, 1, -1,  0,  1, 0, 0},
    { 0,  0, 1, -1,  0, -1, 0, 0},
    {-1, -1, 0,  0,  1,  0, 0, 0},
    {-1,  1, 0,  0, -1,  0, 0, 0},
};

// Project each configured input onto the fixed simulated hull. Factory
// columns have four unit entries each. Sway and yaw share a motor pattern,
// so distinguish those two by the source channel before summing forces.
static float response[6][8];
static void map_hull(const control_settings_t *settings) {
    memset(response, 0, sizeof(response));
    for (int axis = 0; axis < 6; ++axis) {
        for (int input = 0; input < 8; ++input) {
            if ((axis == 1 && input == 4) || (axis == 4 && input == 1)) continue;
            for (int pin = 0; pin < 8; ++pin) {
                int motor = settings->identifiers[pin];
                response[axis][input] += allocation[pin][axis] * settings->spin[pin]
                    * settings->allocation[motor][input] * 0.25f;
            }
        }
    }
}

// RovConfig defaults at firmware cc11455. control_init supplies the identity
// pin order, positive spin directions and unit translation coefficients.
void reset(void) {
    control_init(&state);
    control_settings_t settings = state.settings;
    settings.roll = settings.pitch = settings.yaw = (control_axis_t){6, 2, 0.6f, 120};
    settings.depth = (control_axis_t){2, 0, 0.5f, 0.5f};
    settings.power[0] = 30;
    settings.power[1] = 50;
    settings.power[2] = 30;
    memcpy(settings.allocation, allocation, sizeof(allocation));
    control_apply_settings(&state, &settings);
    map_hull(&state.settings);
    memset(direction, 0, sizeof(direction));
    memset(demand, 0, sizeof(demand));
    memset(&output, 0, sizeof(output));
    for (int i = 0; i < 8; ++i) output.motors[i] = 1000;
}

// Flat transfer buffer keeps the JS boundary independent of C struct padding.
static float tuning[23 + 16 + 64 + 1 + 64];
float *parameters(void) { return tuning; }

void configure(void) {
    control_settings_t settings = state.settings;
    control_axis_t *axes[] = {&settings.pitch, &settings.roll, &settings.yaw, &settings.depth};
    for (int i = 0; i < 4; ++i) {
        const float *v = tuning + i * 4;
        *axes[i] = (control_axis_t){v[0], v[1], v[2], v[3]};
    }
    memcpy(settings.coefficients, tuning + 16, sizeof(settings.coefficients));
    memcpy(settings.power, tuning + 19, sizeof(settings.power));
    settings.fpv_mode = tuning[22] != 0;
    for (int i = 0; i < 8; ++i) {
        settings.identifiers[i] = (uint8_t)tuning[23 + i];
        settings.spin[i] = (int8_t)tuning[31 + i];
    }
    memcpy(settings.allocation, tuning + 39, sizeof(settings.allocation));
    settings.nullspace_count = (uint32_t)tuning[103];
    memcpy(settings.nullspace, tuning + 104, sizeof(settings.nullspace));
    control_apply_settings(&state, &settings);
    map_hull(&state.settings);
}

float *inputs(void) { return direction; }
float *axes(void) { return demand; }
uint16_t *motors(void) { return output.motors; }
float *attitude(void) { return output.current_q; }
float *target(void) { return output.desired_q; }
float target_depth(void) { return output.desired_depth; }
void set_depth(float depth) { control_set_depth(&state, depth); }

void command(float depth, float rate, int stabilized, int holding) {
    control_pressure(&state, depth, rate);
    control_command(&state, direction, 1.0f / 60.0f, stabilized, holding);
}

int sample(float ax, float ay, float az, float gx, float gy, float gz) {
    const control_sample_t imu = {.accel = {ax, ay, az}, .gyro = {gx, gy, gz}};
    // The factory sway and yaw columns are negatives of each other. Motor
    // outputs alone cannot recover the six independent body demands. Read
    // them with an identity mixer on a disposable copy of this sample.
    control_state_t probe = state;
    control_output_t unmixed;
    memset(probe.settings.allocation, 0, sizeof(probe.settings.allocation));
    probe.settings.nullspace_count = 0;
    for (int i = 0; i < 8; ++i) {
        probe.settings.allocation[i][i] = 1;
        probe.settings.identifiers[i] = i;
        probe.settings.spin[i] = 1;
    }
    control_step(&probe, &imu, 0.002f, &unmixed);
    for (int i = 0; i < 6; ++i) {
        float force = 0;
        for (int j = 0; j < 8; ++j) force += response[i][j] * (unmixed.motors[j] - 1000);
        demand[i] = force / 300.0f;
    }

    control_step(&state, &imu, 0.002f, &output);
    return output.work_percent;
}
